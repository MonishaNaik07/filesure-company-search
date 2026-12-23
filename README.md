# FileSure Company Search

A responsive company directory search built with React, TypeScript, Vite, Tailwind CSS and Fuse.js.

## Features
- Fuzzy search across registered company names, former names and company numbers
- Filters for state and company status
- Company detail modal with incorporation date and paid-up capital
- Responsive layout and clear empty/error states
- Local CSV dataset served from `public/data/companies.csv`

## Run locally
```bash
npm install
npm run dev
```

## Production build
```bash
npm run build
npm run preview
```

## Deploy
Import this public repository into Vercel or Netlify. Use the default Vite build settings:
- Build command: `npm run build`
- Output directory: `dist`

## Dataset
The supplied 600-row CSV is stored at `public/data/companies.csv`.
