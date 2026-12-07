# SimLab — Class 8 PCTB Labs

Powered by Beta Works.

Twelve Class 8 science labs, each a single-file HTML page in [`public/final-sims/`](public/final-sims/).

## Run

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

```bash
npm test
npm run build
```

## Add a lab

1. Put the HTML file in `public/final-sims/` (see `00-SHARED-SPEC.md` there).
2. Add its metadata in `src/data/simulations.ts` and a cover in `public/covers/`.
