const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const DATA_FILE = path.join(DATA_DIR, "movies.json");
const CONTENT_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml"
};

async function readMovies() {
    try {
        return JSON.parse(await fs.readFile(DATA_FILE, "utf8"));
    } catch (error) {
        if (error.code !== "ENOENT") throw error;
        await fs.mkdir(DATA_DIR, { recursive: true });
        const seed = [
            { id: randomUUID(), title: "Interstellar", year: 2014, genre: "Sci-fi", rating: 8.7, status: "to-watch", poster: "", description: "Putovanje kroz svemir u potrazi za novim domom za čovečanstvo.", createdAt: "2026-10-30T12:00:00.000Z" },
            { id: randomUUID(), title: "Parasite", year: 2019, genre: "Triler", rating: 8.5, status: "watched", poster: "", description: "Dve porodice iz različitih svetova ulaze u neobičan odnos.", createdAt: "2026-10-29T12:00:00.000Z" },
            { id: randomUUID(), title: "The Grand Budapest Hotel", year: 2014, genre: "Komedija", rating: 8.1, status: "to-watch", poster: "", description: "Avantura hotelskog konsijerža i njegovog mladog pomoćnika.", createdAt: "2026-10-28T12:00:00.000Z" },
            { id: randomUUID(), title: "Spirited Away", year: 2001, genre: "Animacija", rating: 8.6, status: "watched", poster: "", description: "Devojčica pronalazi put kroz čudesni svet duhova.", createdAt: "2026-10-27T12:00:00.000Z" },
            { id: randomUUID(), title: "Whiplash", year: 2014, genre: "Drama", rating: 8.5, status: "to-watch", poster: "", description: "Mladi bubnjar pomera granice pod strogim mentorom.", createdAt: "2026-10-26T12:00:00.000Z" },
            { id: randomUUID(), title: "Arrival", year: 2016, genre: "Sci-fi", rating: 7.9, status: "watched", poster: "", description: "Lingvistkinja pokušava da razume poruku vanzemaljskih posetilaca.", createdAt: "2026-10-25T12:00:00.000Z" }
        ];
        await writeMovies(seed);
        return seed;
    }
}

async function writeMovies(movies) {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(DATA_FILE, `${JSON.stringify(movies, null, 2)}\n`, "utf8");
}

function sendJson(response, status, value) {
    response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    response.end(JSON.stringify(value));
}

async function readBody(request) {
    let body = "";
    for await (const chunk of request) {
        body += chunk;
        if (body.length > 1_000_000) throw Object.assign(new Error("Zahtev je prevelik."), { status: 413 });
    }
    try {
        return body ? JSON.parse(body) : {};
    } catch {
        throw Object.assign(new Error("Telo zahteva mora biti validan JSON."), { status: 400 });
    }
}

function validateMovie(movie, partial = false) {
    if (!partial && (!movie.title || typeof movie.title !== "string" || !movie.title.trim())) {
        return "Naslov filma je obavezan.";
    }
    if (movie.title !== undefined && (typeof movie.title !== "string" || !movie.title.trim())) return "Naslov filma ne može biti prazan.";
    if (movie.year !== undefined && movie.year !== null && (!Number.isInteger(movie.year) || movie.year < 1888 || movie.year > 2100)) return "Godina nije validna.";
    if (movie.rating !== undefined && movie.rating !== null && (typeof movie.rating !== "number" || movie.rating < 0 || movie.rating > 10)) return "Ocena mora biti između 0 i 10.";
    if (movie.status !== undefined && !["to-watch", "watched"].includes(movie.status)) return "Status nije validan.";
    return null;
}

async function serveStatic(pathname, response) {
    const relative = pathname === "/" ? "index.html" : decodeURIComponent(pathname.slice(1));
    const filePath = path.resolve(ROOT, relative);
    if (!filePath.startsWith(ROOT + path.sep)) {
        sendJson(response, 403, { error: "Pristup odbijen." });
        return;
    }
    try {
        const content = await fs.readFile(filePath);
        response.writeHead(200, { "Content-Type": CONTENT_TYPES[path.extname(filePath)] || "application/octet-stream", "Cache-Control": "no-store" });
        response.end(content);
    } catch {
        sendJson(response, 404, { error: "Stranica nije pronađena." });
    }
}

const server = http.createServer(async (request, response) => {
    const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
    const pathname = decodeURIComponent(url.pathname);

    if (pathname === "/movies" && request.method === "GET") {
        const movies = await readMovies();
        const query = (url.searchParams.get("q") || "").trim().toLocaleLowerCase("sr");
        const result = query
            ? movies.filter(movie => `${movie.title} ${movie.genre || ""} ${movie.description || ""}`.toLocaleLowerCase("sr").includes(query))
            : movies;
        sendJson(response, 200, result);
        return;
    }

    if (pathname === "/movies" && request.method === "POST") {
        try {
            const movie = await readBody(request);
            const validationError = validateMovie(movie);
            if (validationError) return sendJson(response, 400, { error: validationError });
            const movies = await readMovies();
            const created = {
                id: randomUUID(),
                title: movie.title.trim(),
                year: movie.year ?? null,
                genre: String(movie.genre || "").trim(),
                rating: movie.rating ?? null,
                status: movie.status || "to-watch",
                poster: String(movie.poster || "").trim(),
                description: String(movie.description || "").trim(),
                createdAt: new Date().toISOString()
            };
            movies.unshift(created);
            await writeMovies(movies);
            sendJson(response, 201, created);
        } catch (error) {
            sendJson(response, error.status || 500, { error: error.message || "Greška na serveru." });
        }
        return;
    }

    const movieMatch = pathname.match(/^\/movies\/([^/]+)$/);
    if (movieMatch && request.method === "PATCH") {
        try {
            const id = movieMatch[1];
            const patch = await readBody(request);
            const validationError = validateMovie(patch, true);
            if (validationError) return sendJson(response, 400, { error: validationError });
            const movies = await readMovies();
            const index = movies.findIndex(movie => movie.id === id);
            if (index < 0) return sendJson(response, 404, { error: "Film nije pronađen." });
            const allowed = ["title", "year", "genre", "rating", "status", "poster", "description"];
            const cleanPatch = Object.fromEntries(Object.entries(patch).filter(([key]) => allowed.includes(key)));
            movies[index] = { ...movies[index], ...cleanPatch, title: cleanPatch.title?.trim() || movies[index].title, updatedAt: new Date().toISOString() };
            await writeMovies(movies);
            sendJson(response, 200, movies[index]);
        } catch (error) {
            sendJson(response, error.status || 500, { error: error.message || "Greška na serveru." });
        }
        return;
    }

    if (movieMatch && request.method === "DELETE") {
        const id = movieMatch[1];
        const movies = await readMovies();
        const remaining = movies.filter(movie => movie.id !== id);
        if (remaining.length === movies.length) return sendJson(response, 404, { error: "Film nije pronađen." });
        await writeMovies(remaining);
        response.writeHead(204);
        response.end();
        return;
    }

    if (["GET", "HEAD"].includes(request.method) && !pathname.startsWith("/movies")) {
        await serveStatic(pathname, response);
        return;
    }

    sendJson(response, 404, { error: "API ruta nije pronađena." });
});

server.listen(PORT, () => {
    console.log(`Movie App is running at http://localhost:${PORT}`);
});
