# Vrindavan Restaurant: full-stack food ordering project

Customers browse a 148-dish menu, sign up, place an order and follow it. The kitchen moves orders along and edits the menu.

**Live site: [vrindavan-restaurant.onrender.com](https://vrindavan-restaurant.onrender.com)** (it sleeps when nobody visits, so the first load can take about a minute)

![Home page with a large thali on yellow](docs/home.png)

![Kitchen screen with a new order](docs/kitchen.png)

## Run it

Needs [Node.js](https://nodejs.org) 22.13 or newer. There are no packages to install.

    npm start        # then open http://localhost:3000
    npm test

The first start creates the database and prints the kitchen login in the terminal. Save it. To choose your own, copy `.env.example` to `.env` and set it before the first start. To begin again with an empty database, stop the server and delete the `data` folder.

## Put it online

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/DEEPESHPATEL12/vrindavan-restaurant)

`render.yaml` sets up everything on Render's free plan. The kitchen password is made for you: find `ADMIN_PASSWORD` under the service's Environment page. On the free plan the site sleeps when nobody visits, and its database starts again from empty after each sleep, so accounts and orders are only kept for a short time.

## How it is built

| Layer | What is used |
|---|---|
| Frontend | HTML, CSS and JavaScript modules, no framework (`public/`) |
| Backend | Node.js HTTP server with a JSON API (`server.js`, `src/api.js`) |
| Database | SQLite through Node's built-in `node:sqlite` (`src/db.js`) |
| Login | scrypt password hashes, HttpOnly session cookies, limit on failed tries (`src/auth.js`) |
| Tests | Node's built-in test runner (`test/`) |

`public/shop.js` holds the restaurant details, offers, delivery areas and the price rules. Browser and server both use it, but the server always works out the bill itself.

## Database tables

`users`, `sessions`, `dishes`, `orders`, `order_items` (keeps the name and price at the time of the order), `reviews`

## API

| Method and path | Who | What |
|---|---|---|
| GET `/api/menu`, `/api/reviews`, `/api/me` | anyone | Menu, reviews, who is signed in |
| POST `/api/signup`, `/api/login`, `/api/logout` | anyone | Accounts |
| GET, POST `/api/orders` | customer | List own orders, place an order |
| POST `/api/orders/:id/cancel` | customer | Cancel before the kitchen starts |
| POST `/api/reviews` | customer | Review, after a delivered order |
| GET `/api/admin/orders`, PATCH `/api/admin/orders/:id` | kitchen | See and move orders |
| POST `/api/admin/dishes`, PATCH and DELETE `/api/admin/dishes/:id` | kitchen | Edit the menu |

There is no online payment: orders are pay on delivery.
