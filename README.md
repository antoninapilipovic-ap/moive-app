# Movie App

Movie App je mala aplikacija za filmsku kolekciju sa lokalnim REST API-jem. Podaci se čuvaju u `data/movies.json`.

## Pokretanje

Potrebno je instalirati Node.js. Iz fascikle `movie-app` pokreni:

```bash
node server.js
```

Zatim otvori [http://localhost:3000](http://localhost:3000). Pri prvom pokretanju API automatski upisuje nekoliko primera filmova.

## API

- `GET /movies` — vraća sve filmove; opciono `GET /movies?q=interstellar` pretražuje naslov, žanr i opis.
- `POST /movies` — dodaje film. Obavezno polje: `title`.
- `PATCH /movies/{id}` — menja prosleđena polja filma.
- `DELETE /movies/{id}` — briše film.

Film sadrži `id`, `title`, `year`, `genre`, `rating`, `status`, `poster`, `description` i vreme kreiranja.
