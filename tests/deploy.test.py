"""Jalankan dengan python3 tests/deploy.test.py. Perlu PyYAML hanya untuk tes."""
import os
import subprocess
import tempfile
from pathlib import Path
import unittest
import yaml

ROOT=Path(__file__).resolve().parents[1]
K=ROOT/"kubernetes"
HOST="acara.example.net"
IMAGE="ghcr.io/tim/kunikita:v2026"
SECRET="tls-acara"
ENV={"INVITATION_HOST":HOST,"INVITATION_IMAGE":IMAGE,"INVITATION_TLS":SECRET}

class TestDeployment(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path=Path(self.tmp.name)
        self.log=self.path/"log"
        self.resources=self.path/"render.yaml"
        # Simulasikan semua program yang bisa menyentuh VPS atau cluster.
        for program in ["kubectl","helm","docker","ctr","k3s"]:
            mock=self.path/program
            mock.write_text("""#!/bin/bash
set -eu
cmd="$(basename "$0")"
echo "$cmd $*" >> "$CHECK_LOG"
case "$cmd $*" in
  'kubectl get namespace ciomy '*) echo namespace/ciomy ;;
  'kubectl get ingressclass traefik'*) if [ "$EXISTING" = 1 ]; then echo ingressclass/traefik; fi ;;
  'kubectl apply '*' -f -'|'kubectl apply -f -') cat > "$CHECK_DOCS" ;;
  'kubectl -n ciomy get deployment,'*) echo service/kunikita-invitation ;;
  'docker save '*) echo image ;;
  'k3s ctr '*|'ctr -n '*) cat >/dev/null ;;
esac
""")
            mock.chmod(0o700)

    def command(self, file="apply.sh", options=(), check=True, **values):
        env={"CHECK_LOG":str(self.log),"CHECK_DOCS":str(self.resources),
             "PATH":str(self.path)+os.pathsep+os.environ["PATH"],"EXISTING":"1",**ENV,**values}
        return subprocess.run(["bash",str(K/file),*options],cwd=ROOT,
            env=env,capture_output=True,text=True,check=check)

    def resources_ok(self, data, tls=True):
        deploy,service,ingress=list(yaml.safe_load_all(data))
        self.assertEqual([d["kind"] for d in [deploy,service,ingress]],["Deployment","Service","Ingress"])
        for doc in [deploy,service,ingress]:
            self.assertEqual(doc["metadata"]["namespace"],"ciomy")
            self.assertEqual(doc["metadata"]["name"],"kunikita-invitation")
        tmpl=deploy["spec"]["template"]
        self.assertEqual(tmpl["metadata"]["labels"],service["spec"]["selector"])
        self.assertEqual(tmpl["metadata"]["labels"],deploy["spec"]["selector"]["matchLabels"])
        box=tmpl["spec"]["containers"][0]
        self.assertEqual(box["ports"][0]["name"],service["spec"]["ports"][0]["targetPort"])
        self.assertIn("listen "+str(box["ports"][0]["containerPort"])+";",(ROOT/"nginx.conf").read_text())
        spec=ingress["spec"]
        self.assertEqual(spec["ingressClassName"],"traefik")
        rule=spec["rules"][0]
        self.assertEqual(rule["host"],HOST)
        target=rule["http"]["paths"][0]["backend"]["service"]
        self.assertEqual(target["name"],service["metadata"]["name"])
        self.assertEqual(target["port"]["name"],service["spec"]["ports"][0]["name"])
        annotations=ingress["metadata"]["annotations"]
        prefix="traefik.ingress.kubernetes.io/router."
        if tls:
            self.assertEqual(spec["tls"],[{"hosts":[HOST],"secretName":SECRET}])
            self.assertEqual(annotations[prefix+"tls"],"true")
            self.assertEqual(annotations[prefix+"entrypoints"],"websecure")
        else:
            self.assertNotIn("tls",spec)
            self.assertNotIn(prefix+"tls",annotations)
            self.assertEqual(annotations[prefix+"entrypoints"],"web")
        return box["image"]

    def test_render(self):
        ns=yaml.safe_load((K/"00-namespace.yaml").read_text())
        self.assertEqual((ns["kind"],ns["metadata"]["name"]),("Namespace","ciomy"))
        data=self.command(options=["--render"],INVITATION_TLS="").stdout
        self.assertEqual(self.resources_ok(data,False),IMAGE)
        digest="registry.example.net:5000/k/undangan@sha256:"+"a"*64
        data=self.command(options=["--render"],INVITATION_IMAGE=digest).stdout
        self.assertEqual(self.resources_ok(data),digest)
        self.assertFalse(self.log.exists())

    def test_invalid(self):
        for opt in [{"INVITATION_HOST":"liveciomy.my.id"},{"INVITATION_HOST":"undangan.example.com"},
                    {"INVITATION_HOST":"https://example.net/x"},{"INVITATION_TLS":"x\nother: 1"},
                    {"INVITATION_IMAGE":"x:latest"},{"INVITATION_IMAGE":"bad image:tag"}]:
            self.assertNotEqual(self.command(check=False,**opt).returncode,0)
        self.assertFalse(self.log.exists())

    def test_dryrun(self):
        self.command(options=["--dry-run=server"])
        self.assertEqual(self.resources_ok(self.resources.read_text()),IMAGE)
        log=self.log.read_text()
        self.assertIn("kubectl apply --dry-run=server -f -",log)
        self.assertNotIn("rollout",log)
        self.assertNotIn("kubectl apply -f",log)

    def test_apply(self):
        self.command()
        self.assertEqual(self.resources_ok(self.resources.read_text()),IMAGE)
        log=self.log.read_text()
        self.assertIn("kubectl apply -f -",log)
        self.assertIn("rollout status deployment/kunikita-invitation",log)
        self.assertNotIn("ciomy-live",log)
        self.assertNotIn("helm",log)

    def test_local(self):
        self.command("deploy-local.sh")
        image=self.resources_ok(self.resources.read_text())
        self.assertTrue(image.startswith("localhost/kunikita-invitation:"))
        log=self.log.read_text()
        self.assertIn("docker build --tag "+image,log)
        self.assertIn("k3s ctr images import -",log)
        self.assertNotIn("docker push",log)

    def test_controller(self):
        values=yaml.safe_load((K/"traefik/values.yaml").read_text())
        self.assertEqual(values["providers"]["kubernetesIngress"]["namespaces"],["ciomy"])
        self.assertEqual(values["ingressClass"]["name"],"traefik")
        self.assertFalse(values["ingressClass"]["isDefaultClass"])
        self.command("traefik/install.sh")
        self.assertNotIn("helm install",self.log.read_text())
        self.command("traefik/install.sh",EXISTING="0")
        self.assertIn("helm install kunikita-traefik",self.log.read_text())

if __name__=="__main__":
    unittest.main(verbosity=2)
