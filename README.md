# the-wong-nutrition

My custom nutrition tracker app. Log a meal from a photo or a barcode, fix the estimate with a tap or two, and see the day's calories, protein, carbs and fat.

It is a web app first. It installs to a phone's home screen, and the same code is meant to be wrapped for Android and iOS later.

## What works in this version

- **Photo logging.** Take or choose a photo. The server asks a vision model for each item on the plate, its weight with a low to high range, and its nutrients per 100 g.
- **Quick correction.** Portion chips (½ to 2) per item, an exact weight in grams, remove an item, add one the photo missed.
- **Barcode logging.** Scan with the camera or type the number. Products come from [Open Food Facts](https://world.openfoodfacts.org). Unknown products can be entered from the label.
- **Meals.** Breakfast, Lunch and Dinner buttons on the day view start a photo, barcode or typed entry for that meal.
- **Day view.** Calories and macros against optional targets.
- **Calories burned.** A second dial shows the day's total from Google Health, updated automatically once connected.
- **Settings.** Targets, dark (default), light or system theme, CSV export, delete all data.

## How accurate it is

A photo gives an estimate, not a measurement. Published tests of general vision models put single-meal calorie error at roughly 20 to 35%, with protein and fat less reliable, and hidden oil, sauces and drinks are the usual misses. Every photo estimate shows a range and the model's own confidence in each item, which is a self-rating rather than a measured accuracy, and correcting an item or scanning a pack replaces the estimate with a firmer number. Averages over a week are more trustworthy than a single meal.

## Run it

Requires Node 22.

```bash
npm install
cp .env.example .env.local   # then fill in what you need
npm run dev
```

Photo estimates use Google Gemini by default: put a key from [Google AI Studio](https://aistudio.google.com/apikey) in `GEMINI_API_KEY`. Anthropic's Claude works too. Without a model key the app returns clearly labelled sample estimates, so everything can be tried at no cost.

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Google Gemini key, the default provider. With no model key at all, estimates are samples. |
| `ANTHROPIC_API_KEY` | Optional Claude key. Used when there is no Gemini key, or when `NUTRITION_MODEL` names a Claude model. |
| `NUTRITION_MODEL` | Optional vision model id. Defaults to `gemini-helium`, or `claude-opus-5-5` on Claude. |
| `MEAL_REGION` | Optional place name, so local dishes are named and sized correctly. |
| `APP_ACCESS_CODE` | Shared code required on API calls. Mandatory in production when a model key is set. |
| `GOOGLE_HEALTH_CLIENT_ID`, `GOOGLE_HEALTH_CLIENT_SECRET` | Optional Google credentials for calories burned. See below. |
| `APP_URL` | Where you open the app. Defaults to `http://localhost:3000`. |
| `OPEN_FOOD_FACTS_BASE_URL` | Barcode database. Override only for testing. |

Never commit `.env.local` or any real key. This repository is public.

## Connect Google Health

Google Health collects data from Fitbit, Pixel Watch and other apps. This needs a personal Google account (not a work or school one) that is already signed in to the Google Health phone app.

1. With that account, create a project at [Google Cloud, personal app](https://console.cloud.google.com/auth/overview/personal) and choose the **Web application** type.
2. Add this redirect URI exactly: `http://localhost:3000/api/google-health/callback` (or the same path on your `APP_URL`).
3. Copy the client ID and secret into `.env.local`. The secret is shown only once.
4. In that project's API library, enable **Google Health API**.
5. Under **Data Access**, add the scope `https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly`.
6. Open Settings in the app and press **Connect**.

If a personal project will not accept that scope, make a separate project with an **External** audience, repeat the steps, then publish it to production and click through Google's unverified-app warning. Leaving it in testing means reconnecting every 7 days.

The number is Google's total for the day, including what the body burns at rest. Google fills gaps with an estimate, so a day without wearing the watch can still show a number.

## Checks

```bash
npm run typecheck
npm test
npm run build
```

## Where data goes

- Meals and settings are stored in the browser on the device (`localStorage`). There is no account and no server database yet.
- Photos are resized in the browser, sent to the server for one estimate, passed to the model provider, and not stored by this app. With Gemini the app also asks Google not to store the request, but on the free tier Google may use what you send to improve its products; the paid tier does not.
- Calories burned are read from Google Health when shown and not stored. The Google sign-in is kept encrypted in a cookie that page scripts cannot read, and Disconnect withdraws it.
- Barcode numbers are sent from the server to Open Food Facts.

## Layout

```
src/app            screens and the two API routes
src/components     shared interface pieces
src/lib/nutrition  data model, maths and validation
src/lib/estimator  photo estimators (model-backed and sample), behind one interface
src/lib/barcode    Open Food Facts lookup
src/lib/health     Google Health sign-in and calories burned
src/lib/store      on-device storage
src/lib/server     access check and request-size guard
tests              unit and route tests
```

## Known gaps

- Camera barcode scanning uses the browser's Barcode Detection API, which Chrome on Android has and Safari on iPhone does not. Typing the number works everywhere.
- No rate limiting. Use a long random access code and the host's own limits.
- No regional food database yet: nutrient values for photographed food come from the model.
- Data lives on one device. Sync, sign-in and photo history need a hosted database.
- Not yet tried against real meals; a test set of weighed meals is the next step.

## Credits

Product data: Open Food Facts, available under the Open Database License.
