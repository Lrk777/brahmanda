PY ?= python3

.PHONY: all ingest check test build clean

all: check test build   ## quality gate → tests → build

ingest:                 ## refresh data/visvarupa/snapshot.json from the Viśvarūpa MCP server (cached)
	$(PY) -m pipeline.ingest

check:                  ## run the 14-check data quality gate only
	$(PY) -m pipeline.build --check

test:
	$(PY) -m pytest -q

build:                  ## dist/index.html + dist/art/ (public), dist/atelier.html (recruiters), graph.json, report.json
	$(PY) -m pipeline.build

clean:
	rm -rf dist .pytest_cache
