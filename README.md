# PulseWorks AI

PulseWorks is my MERN internship project. It started as a React workspace for keeping track of team tasks. The Employees page is the easiest place to see the full stack working together: add someone, edit their email, and refresh the page. Express saves the change in MongoDB, so you can find the same record in Compass.

## What you can try

- **In the browser:** manage employee records, organize tasks by project, and browse the team directory. The task board saves to browser storage, and the directory uses sample data from JSONPlaceholder.
- **In Postman:** register an account, log in, and request your profile. Passwords are hashed with bcrypt and the login token lasts one hour. The sign-in and registration screens in the frontend are still previews.
- **Profile photos:** a signed-in user can upload a JPG, PNG, or WebP up to 2 MB. The backend checks the file, uploads it to Cloudinary, and saves its URL and public ID on the user. Replacing a photo also removes the previous asset.

## Run it locally

You'll need Node.js, npm, and a MongoDB connection. For profile photos you'll also need a Cloudinary account.

From the project root, open a terminal for the backend:

```sh
cd backend
npm ci
cp -n .env.example .env
```

Open `backend/.env`. Set `MONGODB_URI` to your connection string and `JWT_SECRET` to a random secret of at least 32 bytes. Fill in the three `CLOUDINARY_` values for uploads. Then run `npm run dev`. Open [the health endpoint](http://localhost:3000/api/health) and look for `"database": "connected"`.

In a second terminal, start the frontend from the project root:

```sh
npm ci
npm run dev
```

Open the URL Vite prints. If it picks a different port from 5173, set `CLIENT_ORIGIN` in `backend/.env` to that exact URL (without a trailing slash) and restart the backend.

## Try the profile workflow

Import the [profile Postman collection](backend/postman/Profile.postman_collection.json). Send **Register demo user**, **Log in**, then **Read my account**. The login request saves the token for the remaining requests.

For **Upload image**, choose [the sample PNG](backend/postman/fixtures/avatar.png) in the `image` form-data field. Open `pulseworksDB → users` in Compass and find the demo account. Its public ID identifies the same photo in Cloudinary. The collection also includes replacement, validation, and deletion requests.

## Tests

Run `npm test` in `backend` for the API tests. They use a temporary MongoDB database and simulate Cloudinary for the upload tests. From the project root, run `npm test` for task logic, `npm run test:components` for React interactions, and `npm run build` for the production frontend.

## UI credits

Some UI components are adapted from [shadcn/ui](https://ui.shadcn.com/). The following notice applies to those components.

<details>
<summary>shadcn/ui MIT license</summary>

MIT License

Copyright (c) 2023 shadcn

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

</details>
