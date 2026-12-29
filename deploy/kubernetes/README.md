# Kubernetes manifests

Apply in this order, after replacing the example images, addresses and values (full guide in `docs/en/guides/developers/self-hosted-deployment.md`):

```sh
kubectl apply -f 00-namespace.yaml -f 10-config.yaml -f 30-storage.yaml
# Create the Secrets (see 20-secrets.example.yaml); do not apply that file with empty values.
kubectl apply -f 40-auth.yaml -f 50-web.yaml -f 60-sync.yaml -f 70-ingress.yaml
kubectl -n git-wrapped create job --from=cronjob/wrapped-sync wrapped-sync-first
```

- `80-networkpolicy.yaml` is optional: apply it if your network plugin enforces NetworkPolicy, after reviewing the egress ports.
- `keys-reader.yaml` is only used on encrypted instances, to copy the keys from the private volume.
