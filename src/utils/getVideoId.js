// Pulls the 11-character video ID out of any common YouTube URL format.
// Returns null if the link isn't a YouTube video URL.
const getVideoId = link => {
    let url;
    try {
        url = new URL(link);
    } catch {
        return null;
    }

    const host = url.hostname.replace(/^(www\.|m\.|music\.)/, '');
    let id = null;

    if (host === 'youtu.be') {
        // https://youtu.be/ID?si=...
        id = url.pathname.slice(1);
    } else if (host === 'youtube.com') {
        if (url.pathname === '/watch') {
            // https://www.youtube.com/watch?v=ID&t=30s
            id = url.searchParams.get('v');
        } else {
            // https://www.youtube.com/shorts/ID, /embed/ID, /live/ID
            const match = url.pathname.match(/^\/(shorts|embed|live)\/([^/]+)/);
            if (match) id = match[2];
        }
    }

    return /^[\w-]{11}$/.test(id) ? id : null;
};

module.exports = getVideoId;
