const movieGrid = document.querySelector("#movieGrid");
const searchInput = document.querySelector("#searchInput");
const sortSelect = document.querySelector("#sortSelect");
const movieCount = document.querySelector("#movieCount");
const toWatchCount = document.querySelector("#toWatchCount");
const watchedCount = document.querySelector("#watchedCount");
const emptyState = document.querySelector("#emptyState");
const emptyTitle = document.querySelector("#emptyTitle");
const emptyCopy = document.querySelector("#emptyCopy");
const resultMessage = document.querySelector("#resultMessage");
const movieDialog = document.querySelector("#movieDialog");
const deleteDialog = document.querySelector("#deleteDialog");
const movieForm = document.querySelector("#movieForm");
const toast = document.querySelector("#toast");

const API_URL = "/movies";
const posterThemes = ["blue", "purple", "orange", "green", "pink", "gold"];
let allMovies = [];
let activeFilter = "all";
let pendingDeleteId = null;
let searchTimer;
let toastTimer;

async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: { "Content-Type": "application/json", ...(options.headers || {}) }
    });
    if (response.status === 204) return null;
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `API greška (${response.status})`);
    return data;
}

function setMessage(message = "") {
    resultMessage.textContent = message;
}

function showToast(message, isError = false) {
    toast.textContent = message;
    toast.classList.toggle("error", isError);
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

async function loadMovies(query = "") {
    setMessage("");
    try {
        const url = new URL(API_URL, window.location.origin);
        if (query) url.searchParams.set("q", query);
        allMovies = await apiRequest(url);
        updateStats(allMovies);
        renderMovies();
    } catch (error) {
        allMovies = [];
        updateStats(allMovies);
        renderMovies();
        setMessage(`${error.message}. Pokreni API komandom: node server.js`);
    }
}

function updateStats(movies) {
    movieCount.textContent = movies.length;
    toWatchCount.textContent = movies.filter(movie => movie.status !== "watched").length;
    watchedCount.textContent = movies.filter(movie => movie.status === "watched").length;
}

function renderMovies() {
    const query = searchInput.value.trim().toLocaleLowerCase("sr");
    let movies = allMovies.filter(movie => {
        const matchesQuery = !query || movie.title.toLocaleLowerCase("sr").includes(query) || (movie.genre || "").toLocaleLowerCase("sr").includes(query);
        const matchesFilter = activeFilter === "all" || (activeFilter === "watched" ? movie.status === "watched" : movie.status !== "watched");
        return matchesQuery && matchesFilter;
    });

    if (sortSelect.value === "title") movies.sort((a, b) => a.title.localeCompare(b.title, "sr"));
    if (sortSelect.value === "year") movies.sort((a, b) => (b.year || 0) - (a.year || 0));
    if (sortSelect.value === "rating") movies.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    if (sortSelect.value === "recent") movies.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    movieGrid.replaceChildren(...movies.map(createMovieCard));
    emptyState.hidden = movies.length > 0;
    if (!allMovies.length) {
        emptyTitle.textContent = "Još nema filmova";
        emptyCopy.textContent = "Dodaj prvi film i napravi svoju listu za gledanje.";
    } else if (!movies.length) {
        emptyTitle.textContent = "Nema rezultata";
        emptyCopy.textContent = "Probaj drugu pretragu ili promeni filter.";
    }
}

function createMovieCard(movie, index) {
    const card = document.createElement("article");
    card.className = "movie-card";

    const poster = document.createElement("div");
    poster.className = `poster poster--${posterThemes[index % posterThemes.length]}`;
    if (movie.poster) {
        const image = document.createElement("img");
        image.className = "poster-image";
        image.src = movie.poster;
        image.alt = `Poster filma ${movie.title}`;
        image.loading = "lazy";
        image.onerror = () => image.remove();
        poster.append(image);
    }
    const shade = document.createElement("div");
    shade.className = "poster-shade";
    const status = document.createElement("span");
    status.className = "poster-status";
    status.textContent = movie.status === "watched" ? "ODGLEDAN" : "ZA GLEDANJE";
    poster.append(shade, status);
    if (movie.rating !== null && movie.rating !== undefined && movie.rating !== "") {
        const rating = document.createElement("span");
        rating.className = "poster-rating";
        rating.innerHTML = `<span aria-hidden="true">★</span> ${Number(movie.rating).toFixed(1)}`;
        poster.append(rating);
    }
    if (!movie.poster) {
        const monogram = document.createElement("span");
        monogram.className = "poster-monogram";
        monogram.textContent = movie.title.split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase();
        poster.append(monogram);
    }

    const info = document.createElement("div");
    info.className = "movie-info";
    const titleLine = document.createElement("div");
    titleLine.className = "movie-title-line";
    const title = document.createElement("h3");
    title.className = "movie-title";
    title.textContent = movie.title;
    titleLine.append(title);
    if (movie.year) {
        const year = document.createElement("span");
        year.className = "movie-year";
        year.textContent = movie.year;
        titleLine.append(year);
    }
    const meta = document.createElement("div");
    meta.className = "movie-meta";
    meta.textContent = movie.genre || "Film";
    if (movie.year) {
        const dot = document.createElement("span");
        dot.className = "meta-dot";
        dot.textContent = "·";
        const type = document.createElement("span");
        type.textContent = "Film";
        meta.append(dot, type);
    }
    const description = document.createElement("p");
    description.className = "movie-description";
    description.textContent = movie.description || "Dodaj kratak opis ovog filma.";
    const footer = document.createElement("div");
    footer.className = "card-footer";
    const statusLabel = document.createElement("span");
    statusLabel.className = `status-label${movie.status === "watched" ? " watched" : ""}`;
    statusLabel.innerHTML = `<i></i>${movie.status === "watched" ? "Odgledan" : "Na listi"}`;
    const actions = document.createElement("div");
    actions.className = "card-actions";
    const editButton = document.createElement("button");
    editButton.className = "icon-button";
    editButton.type = "button";
    editButton.title = "Izmeni film";
    editButton.setAttribute("aria-label", `Izmeni film ${movie.title}`);
    editButton.textContent = "✎";
    editButton.addEventListener("click", () => openEditDialog(movie));
    const deleteButton = document.createElement("button");
    deleteButton.className = "icon-button delete";
    deleteButton.type = "button";
    deleteButton.title = "Obriši film";
    deleteButton.setAttribute("aria-label", `Obriši film ${movie.title}`);
    deleteButton.textContent = "⌫";
    deleteButton.addEventListener("click", () => openDeleteDialog(movie));
    actions.append(editButton, deleteButton);
    footer.append(statusLabel, actions);
    info.append(titleLine, meta, description, footer);
    card.append(poster, info);
    return card;
}

function openAddDialog() {
    movieForm.reset();
    document.querySelector("#movieId").value = "";
    document.querySelector("#dialogTitle").textContent = "Dodaj film";
    document.querySelector("#saveButton").textContent = "Sačuvaj film";
    document.querySelector("#formError").textContent = "";
    movieDialog.showModal();
    document.querySelector("#titleInput").focus();
}

function openEditDialog(movie) {
    document.querySelector("#movieId").value = movie.id;
    document.querySelector("#titleInput").value = movie.title || "";
    document.querySelector("#yearInput").value = movie.year || "";
    document.querySelector("#genreInput").value = movie.genre || "";
    document.querySelector("#ratingInput").value = movie.rating ?? "";
    document.querySelector("#statusInput").value = movie.status || "to-watch";
    document.querySelector("#posterInput").value = movie.poster || "";
    document.querySelector("#descriptionInput").value = movie.description || "";
    document.querySelector("#dialogTitle").textContent = "Izmeni film";
    document.querySelector("#saveButton").textContent = "Sačuvaj izmene";
    document.querySelector("#formError").textContent = "";
    movieDialog.showModal();
    document.querySelector("#titleInput").focus();
}

function openDeleteDialog(movie) {
    pendingDeleteId = movie.id;
    document.querySelector("#deleteTitle").textContent = `Obrisati „${movie.title}”?`;
    deleteDialog.showModal();
}

document.querySelectorAll(".close-dialog").forEach(button => button.addEventListener("click", () => movieDialog.close()));
document.querySelector("#addMovieButton").addEventListener("click", openAddDialog);
document.querySelector("#emptyAddButton").addEventListener("click", openAddDialog);
document.querySelectorAll(".filter-tab").forEach(button => button.addEventListener("click", () => {
    document.querySelector(".filter-tab.active")?.classList.remove("active");
    button.classList.add("active");
    activeFilter = button.dataset.filter;
    renderMovies();
}));
sortSelect.addEventListener("change", renderMovies);
searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => loadMovies(searchInput.value.trim()), 240);
});

movieForm.addEventListener("submit", async event => {
    event.preventDefault();
    const id = document.querySelector("#movieId").value;
    const formData = new FormData(movieForm);
    const movie = {
        title: formData.get("title").trim(),
        year: formData.get("year") ? Number(formData.get("year")) : null,
        genre: formData.get("genre").trim(),
        rating: formData.get("rating") ? Number(formData.get("rating")) : null,
        status: formData.get("status"),
        poster: formData.get("poster").trim(),
        description: formData.get("description").trim()
    };
    const saveButton = document.querySelector("#saveButton");
    const formError = document.querySelector("#formError");
    saveButton.disabled = true;
    formError.textContent = "";
    try {
        if (id) {
            await apiRequest(`${API_URL}/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(movie) });
            showToast("Izmene su sačuvane.");
        } else {
            await apiRequest(API_URL, { method: "POST", body: JSON.stringify(movie) });
            showToast("Film je dodat u kolekciju.");
        }
        movieDialog.close();
        await loadMovies(searchInput.value.trim());
    } catch (error) {
        formError.textContent = error.message;
    } finally {
        saveButton.disabled = false;
    }
});

document.querySelector("#cancelDelete").addEventListener("click", () => deleteDialog.close());
document.querySelector("#confirmDelete").addEventListener("click", async () => {
    if (!pendingDeleteId) return;
    const button = document.querySelector("#confirmDelete");
    button.disabled = true;
    try {
        await apiRequest(`${API_URL}/${encodeURIComponent(pendingDeleteId)}`, { method: "DELETE" });
        deleteDialog.close();
        showToast("Film je obrisan.");
        pendingDeleteId = null;
        await loadMovies(searchInput.value.trim());
    } catch (error) {
        deleteDialog.close();
        showToast(error.message, true);
    } finally {
        button.disabled = false;
    }
});

document.addEventListener("keydown", event => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInput.focus();
    }
});

loadMovies();
