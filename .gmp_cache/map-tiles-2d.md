# Return an image file of a 2D roadmap tile for a set of map tile coordinates and zoom level

## Overview

Roadmap tiles are 2D image tiles based on vector topographic data with Google’s
cartographic styling. They include roads, buildings, points of interest, and
political boundaries.

To retrieve roadmap tiles via the Map Tiles API, you must follow a two-step
workflow:

1.  Create a session token specifying the `roadmap` map type and localization
    options.
2.  Request individual 2D tile images using the session token, zoom level (`z`),
    and tile coordinates (`x`, `y`).

--------------------------------------------------------------------------------

## Step 1: Create a Roadmap Session Token

Before requesting tiles, you must generate a session token. Because the session
token applies to the entire session, you configure your map options (such as
`mapType`, `language`, and `region`) once during session creation rather than on
every individual tile request.

### Endpoint

`POST https://tile.googleapis.com/v1/createSession`

### Request Example

```bash
curl -X POST -d '{
  "mapType": "roadmap",
  "language": "en-US",
  "region": "US"
}' \
-H 'Content-Type: application/json' \
-H 'X-Goog-Maps-Solution-ID: gmp_git_agentskills_v1' \
"https://tile.googleapis.com/v1/createSession?key=YOUR_API_KEY"
```

The response will return a JSON payload containing a `session` token string.
Save this token for subsequent tile requests.

--------------------------------------------------------------------------------

## Step 2: Request a 2D Roadmap Tile

Once you have a valid session token, make an HTTPS `GET` request to retrieve the
image file for specific tile coordinates and zoom level.

### Endpoint

`GET https://tile.googleapis.com/v1/2dtiles/{z}/{x}/{y}`

### Path Parameters

*   **`z`** (Required): The zoom level, ranging from `0` (entire world in a
    single tile) to `22`.
*   **`x`** (Required): The horizontal tile coordinate.
*   **`y`** (Required): The vertical tile coordinate.

> **Important:** Tile coordinates (`x`, `y`) are grid indices and are **not**
> the same as geographic coordinates (latitude/longitude).

### Query Parameters

*   **`session`** (Required): The session token generated in Step 1.
*   **`key`** (Required): Your Google Maps Platform API key.
*   **`orientation`** (Optional): Specifies the number of degrees of
    counter-clockwise rotation of the tile image.
    *   Valid values: `0` (default), `90`, `180`, `270`.
    *   *Note:* The tile coordinate grid itself is **not** rotated if you
        include an `orientation` value. For example, if you set
        `orientation=90`, the `x` coordinate still defines the left-to-right
        position of the tile, which in this rotated case corresponds to
        North-to-South on the map.
    *   `orientation` is supported for `roadmap` tiles, as well as for
        `satellite` and `terrain` requests where base imagery is removed using
        `"overlay": true` and `layerTypes` is set.

### Request Structure

```bash
curl -H 'X-Goog-Maps-Solution-ID: gmp_git_agentskills_v1' \
"https://tile.googleapis.com/v1/2dtiles/z/x/y?session=YOUR_SESSION_TOKEN&key=YOUR_API_KEY&orientation=0"
```

--------------------------------------------------------------------------------

## Complete Example: Downloading a World Tile

The following example requests a single roadmap tile containing the entire world
(`z=0`, `x=0`, `y=0`) and saves the binary image response directly to a local
PNG file (`/tmp/example_tile.png`).

```bash
curl -H 'X-Goog-Maps-Solution-ID: gmp_git_agentskills_v1' \
"https://tile.googleapis.com/v1/2dtiles/0/0/0?session=YOUR_SESSION_TOKEN&key=YOUR_API_KEY" \
--output /tmp/example_tile.png
```

### Response Handling

There is no JSON response message from the server for a successful `2dtiles`
request. Instead, the server responds directly with the binary image payload
(e.g., PNG), which you can stream to a file or render directly in a client
application.
