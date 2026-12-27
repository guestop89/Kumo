FROM node:22-alpine
WORKDIR /kumo
COPY . .
RUN mkdir /data && chown node:node /data
USER node
ENV KUMO_DATA=/data KUMO_BIND=0.0.0.0 PORT=8080
VOLUME /data
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:8080/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "cloud.cjs"]
