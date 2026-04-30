.PHONY: up down restart logs ps build api-shell web migrate-up migrate-down clean publish-api

up:
	docker compose up -d --build

down:
	docker compose down

restart:
	docker compose restart api

logs:
	docker compose logs -f --tail=200

ps:
	docker compose ps

build:
	docker compose build

api-shell:
	docker compose exec api sh

web:
	cd web && npm run dev

migrate-up:
	docker compose exec api /server -migrate=up

migrate-down:
	docker compose exec api /server -migrate=down

clean:
	docker compose down -v

publish-api:
	./scripts/docker-build-push.sh
