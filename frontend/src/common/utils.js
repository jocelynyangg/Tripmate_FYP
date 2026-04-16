import { getDownloadURL, ref } from "firebase/storage";
import { storage } from "./firebase";
import axios from "axios";

const CLOUD_NAME = process.env.REACT_APP_CLOUD_NAME;
export const CLOUDINARY_BASE_URL = `https://res.cloudinary.com/${CLOUD_NAME}`;

export async function getImage(imagePath) {
    if (!imagePath) return null;

    try {
        const imageRef = ref(storage, imagePath);
        const url = await getDownloadURL(imageRef); // await the promise
        return url;
    } catch (err) {
        console.error("Error getting profile photo:", err);
        return null;
    }
}

export function getImageList(list, type) {
    const data = Promise.all(
        list.map(async (item) => {
            const imagePath = item[type];
            const url = await getImage(imagePath);
            return { ...item, [type]: url };
        })
    );
    return data;
}

export function capitalize(value) {
    if (!value) return '';
    return value.replace(/\b\w/g, (char) => char.toUpperCase());
}

export function removeSpaces(value) {
    return value.replace(/\s+/g, '');
}

export async function getWikipediaImage(place_name) {
    const url = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
        place_name
    )}&prop=pageimages&pithumbsize=500&format=json&origin=*`;

    try {
        const res = await axios.get(url, { withCredentials: false });
        const data = await res.data;

        const pages = data.query.pages;
        const page = pages[Object.keys(pages)[0]];
        if (page.thumbnail) {
            return page.thumbnail.source;
        }

        if (page.images) {
            const imgTitles = page.images.map(img => img.title); // e.g. ["File:Marina Bay Sands.jpg", ...]
            // Then fetch each image file info:
            const infoRes = await axios.get(`https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(imgTitles[0])}&prop=imageinfo&iiprop=url&format=json&origin=*`, { withCredentials: false });
            const infoData = await infoRes.data;
            const filePage = infoData.query.pages[Object.keys(infoData.query.pages)[0]];
            if (filePage.imageinfo) {
                return filePage.imageinfo[0].url;
            }
        }
    } catch (err) {
        console.error("Wikipedia image fetch error:", err);
        return null;
    }
}

export async function getUnsplashImages(placeName) {
    try {
        console.log(placeName)
        if (!placeName) return;
        const res = await fetch(
            `https://api.unsplash.com/search/photos?query=${encodeURIComponent(placeName)}&per_page=6`,
            {
                headers: {
                    Authorization: `Client-ID ${process.env.REACT_APP_SPLASH_ACCESS_KEY}`,
                },
            }
        );

        const data = await res.json();

        if (!data.results || data.results.length === 0) {
            return null;
        }

        for (let i = 1; i < data.results.length; i++) {
            if (data.results[i]?.urls?.full) {
                return data.results[i].urls.full;
            }
        }

        // If none found, fallback
        return null;
    } catch (err) {
        console.error("Unsplash fetch error:", err);
        return null;
    }
}

export async function getTopVisitedPlaces(country, types = [], limit = 1) {
    const finalResults = [];

    try {
        // Loop through each type you pass (e.g. "restaurant", "tourist attraction")
        for (const type of types) {

            // Step 1: Search Wikipedia for "top restaurants in Singapore"
            const query = `List of ${type} in ${country}`;

            const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
                query
            )}&format=json&origin=*`;

            const searchRes = await axios.get(searchUrl, { withCredentials: false });
            const searchData = searchRes.data;

            if (!searchData.query?.search?.length) continue;

            const pageId = searchData.query.search[0].pageid;

            // Step 2: Parse page HTML
            const contentUrl = `https://en.wikipedia.org/w/api.php?action=parse&pageid=${pageId}&prop=text&format=json&origin=*`;
            const contentRes = await axios.get(contentUrl, { withCredentials: false });
            const contentData = contentRes.data;

            const htmlText = contentData.parse.text["*"];
            const parser = new DOMParser();
            const doc = parser.parseFromString(htmlText, "text/html");

            const liElements = doc.querySelectorAll("li");

            let found = false;

            // Step 3: Extract items from the <li> list
            for (let li of liElements) {
                const text = li.textContent.trim();

                if (
                    !text ||
                    text.includes("See also") ||
                    text.includes("References") ||
                    text.length < 3
                ) continue;

                // Step 4: Get image for each item
                const image = await getWikipediaImage(text);
                if (image) {
                    finalResults.push({
                        type,     // Attach type: restaurant / attraction
                        title: text,
                        image: image || null
                    });

                    found = true;
                    break;
                }
            }
            if (!found) {
                finalResults.push({
                    type,
                    title: null,
                    image: null
                });
            }
        }

        return finalResults;

    } catch (err) {
        console.error("Error fetching attractions:", err);
        return finalResults;
    }
}


// export async function getTopVisitedPlaces(country, limit = 10) {
//     try {
//         const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
//             'List of restaurants in ' + country
//         )}&format=json&origin=*`;

//         const searchRes = await axios.get(searchUrl, { withCredentials: false });
//         const searchData = await searchRes.data;

//         if (!searchData.query.search.length) return [];

//         const pageId = searchData.query.search[0].pageid;

//         // Step 2: Get page HTML content
//         const contentUrl = `https://en.wikipedia.org/w/api.php?action=parse&pageid=${pageId}&prop=text&format=json&origin=*`;
//         const contentRes = await axios.get(contentUrl, { withCredentials: false });
//         const contentData = await contentRes.data;

//         const htmlText = contentData.parse.text['*'];

//         const parser = new DOMParser();
//         const doc = parser.parseFromString(htmlText, 'text/html');
//         const liElements = doc.querySelectorAll('li');

//         const attractions = [];
//         for (let li of liElements) {
//             const text = li.textContent.trim();
//             if (text && !text.includes('See also') && !text.includes('References')) {
//                 const image = await getWikipediaImage(text);
//                 if (image) {
//                     const content = { image, title: text }
//                     attractions.push(content);
//                     if (attractions.length >= limit) break;
//                 }
//             }
//         }

//         return attractions;
//     } catch (err) {
//         console.error('Error fetching attractions:', err);
//         return [];
//     }
// }

export async function getCloudinaryImage(imagePath) {
    if (!imagePath) return null;

    try {
        const url = `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/${imagePath}`;
        return url;
    } catch (err) {
        console.error("Error getting profile photo:", err);
        return null;
    }
}

export async function getCloudinaryImageList(lists) {
    if (!lists) return null;

    try {
        const parsedPosts = lists.map(list => ({
            ...list,
            cover_image_url: list.cover_image
                ? `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/${list.cover_image}`
                : null,
            profile_photo: list.profile_photo
                ? `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/${list.profile_photo}`
                : null,
            agency_profile_photo: list.agency_profile_photo
                ? `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/${list.agency_profile_photo}`
                : null
        }));
        return parsedPosts;
    } catch (err) {
        console.error("Error getting profile photo:", err);
        return null;
    }
}

export async function getCurrentUser() {
    try {
        const res = await axios.get("/api/users/current", { withCredentials: true });
        if (res.data.success) {
            const user = res.data.data;
            const dp = await getCloudinaryImage(user.profile_photo);
            const userData = { name: user.name, username: user.username, profile: dp, email: user.email };
            return userData;
        }
        return null;
    } catch (err) {
        if (err.response) {
            console.error(
                "Failed to get current user:",
                err.response.data.msg ?? err.message
            );
        } else {
            console.error("Failed to get current user:", err.message);
        }
        return null;
    }
}

export function buildCloudinaryUrl(publicId, media_type) {
    return CLOUDINARY_BASE_URL + `/${media_type}/upload/` + publicId;
}

export function formatMoney(value) {
    const num = Number(value);

    if (Number.isInteger(num)) {
        return num.toLocaleString();
    }

    return num.toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}
