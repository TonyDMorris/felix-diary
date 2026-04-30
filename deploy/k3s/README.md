# Deploying Felix's Diary on k3s

## One-time prerequisites

1. **DNS:** point your domain (e.g. `diary.example.com`) at your k3s node's public IP.
2. **TLS:** install cert-manager and a `ClusterIssuer` named `letsencrypt-prod`. Skip if you already have one.
3. **Container registry:** push your built API and web images somewhere the cluster can pull from (Docker Hub, GHCR, your own registry).
4. **R2 bucket:** create the bucket and CORS rules per the upload flow in the project plan.

## Build & push images

From the repo root:

```sh
docker buildx build --platform linux/arm64,linux/amd64 \
  -t YOUR_REGISTRY/felix-api:latest --push ./api

docker buildx build --platform linux/arm64,linux/amd64 \
  -t YOUR_REGISTRY/felix-web:latest --push ./web
```

Update `image:` in `api-deployment.yaml` and `web-deployment.yaml` to match.

## Apply

```sh
kubectl apply -f deploy/k3s/namespace.yaml
cp deploy/k3s/secrets.example.yaml deploy/k3s/secrets.yaml
# edit secrets.yaml with real values, then:
kubectl apply -f deploy/k3s/secrets.yaml
kubectl apply -f deploy/k3s/configmap.yaml
kubectl apply -f deploy/k3s/postgres-statefulset.yaml
kubectl apply -f deploy/k3s/redis-deployment.yaml
kubectl apply -f deploy/k3s/api-deployment.yaml
kubectl apply -f deploy/k3s/web-deployment.yaml
kubectl apply -f deploy/k3s/ingress.yaml
```

The API runs migrations on startup, so no separate migration step is needed.

## Updates

Push new image tags and roll the relevant Deployment:

```sh
kubectl -n felix rollout restart deploy/api
kubectl -n felix rollout restart deploy/web
```

## Useful commands

```sh
kubectl -n felix get pods
kubectl -n felix logs -f deploy/api
kubectl -n felix exec -it postgres-0 -- psql -U felix -d felix
```
