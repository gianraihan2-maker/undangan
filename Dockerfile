FROM nginxinc/nginx-unprivileged:stable-alpine
COPY nginx.conf /etc/nginx/nginx.conf
COPY public/ /usr/share/nginx/html/
USER 101:101
EXPOSE 8080
# Konfigurasi sudah siap dan tidak perlu ditulis ulang saat kontainer mulai.
ENTRYPOINT ["nginx"]
CMD ["-g", "daemon off;"]
