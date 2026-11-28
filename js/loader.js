// Loads shared page parts (header, footer) from components/ into every page,
// so they only have to be maintained in one place.

// Inserts the component HTML into the element and tells other scripts (script.js)
// that the component is now in the DOM
function insertComponent(target, html) {
    target.innerHTML = html;
    markCurrentPage(target);
    target.dispatchEvent(new CustomEvent('componentloaded', { bubbles: true }));
}

// sessionStorage can be blocked (e.g. private mode), then every page fetches again
function readCache(path) {
    try {
        return sessionStorage.getItem('component:' + path);
    } catch (error) {
        return null;
    }
}

function writeCache(path, html) {
    try {
        sessionStorage.setItem('component:' + path, html);
    } catch (error) {
        // Not cached, nothing else to do
    }
}

// Fetches the HTML file at `path` and inserts it into the element matching `selector`.
// From the second page of a visit on, the copy in sessionStorage is inserted
// at once (synchronously), so the header is already there when the browser
// draws the page for the first time. That first picture is what the page
// transition (View Transitions, see style.css) animates to. The file is still
// fetched in the background, so the cache stays up to date for the next page.
// Returns the promise, so other scripts can wait until the component is in the DOM.
function loadComponent(selector, path) {
    const target = document.querySelector(selector);
    const cached = readCache(path);

    if (cached !== null) {
        insertComponent(target, cached);
    }

    return fetch(path)
        .then(response => {
            if (!response.ok) {
                throw new Error(`Could not load ${path} (${response.status})`);
            }
            return response.text();
        })
        .then(html => {
            writeCache(path, html);
            if (cached === null) {
                insertComponent(target, html);
            }
        })
        .catch(error => console.error(error));
}

// Sets aria-current="page" on navigation links that point to the current page
function markCurrentPage(container) {
    const currentPage = location.pathname.split('/').pop() || 'index.html';

    container.querySelectorAll('nav a').forEach(link => {
        if (link.getAttribute('href') === currentPage) {
            link.setAttribute('aria-current', 'page');
        }
    });
}

// Reveals the page once header, footer and fonts are there (or after 1 s at the
// latest), so it appears in one piece instead of building up piece by piece.
// Without this the content would jump down when the header is inserted.
const headerLoaded = loadComponent('#site-header', 'components/header.html');
const footerLoaded = loadComponent('#site-footer', 'components/footer.html');

// Came both parts from the cache, they are already in place: the page is shown
// right away and without its own fade-in, the page transition does that.
if (document.querySelector('#site-header').hasChildNodes()
    && document.querySelector('#site-footer').hasChildNodes()) {
    document.documentElement.classList.add('is-ready', 'is-instant');
}

const fontsReady = Promise.race([
    document.fonts.ready,
    new Promise(resolve => setTimeout(resolve, 1000))
]);

Promise.all([headerLoaded, footerLoaded, fontsReady])
    .then(() => document.documentElement.classList.add('is-ready'));
