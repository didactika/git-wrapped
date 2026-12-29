# Manifiestos de Kubernetes

Aplique en este orden, tras sustituir imágenes, direcciones y valores de ejemplo (guía completa en `docs/es/guides/developers/self-hosted-deployment.md`):

```sh
kubectl apply -f 00-namespace.yaml -f 10-config.yaml -f 30-storage.yaml
# Cree los Secrets (véase 20-secrets.example.yaml); no aplique ese archivo con valores vacíos.
kubectl apply -f 40-auth.yaml -f 50-web.yaml -f 60-sync.yaml -f 70-ingress.yaml
kubectl -n git-wrapped create job --from=cronjob/wrapped-sync wrapped-sync-first
```

- `80-networkpolicy.yaml` es opcional: aplíquelo si su complemento de red aplica NetworkPolicy, después de revisar los puertos de salida.
- `keys-reader.yaml` solo se usa en instancias cifradas, para copiar las claves del volumen privado.
