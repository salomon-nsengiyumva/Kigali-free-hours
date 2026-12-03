# Place photos

Put your own photo for a place in this folder and name it after the place id, for example `kimironko-market.jpg`.
Then in `server/data/places.json` set that place's `"image_url"` to `"/photos/kimironko-market.jpg"`.

Rules for the photos:
- Only use photos you took, or that the owner of the place gave you permission to use.
- Keep each file under 200 KB (about 800 px wide) so the app stays light on 3G.
- Places without a photo show a coloured illustration instead, so a missing photo never breaks the page.

You can also set `"google_maps_url"` for a place to the exact link you copy from Google Maps (Share, Copy link).
The "Photos & details on Google Maps" button then opens that exact place.
