# Typeform → Systeme.io Webhook Middleware

A custom Node.js middleware server that connects Typeform to Systeme.io via webhooks and REST API — with no Zapier, no Pabbly, and no third-party automation tools in the chain.

Built for a wellness platform that needed form assessment responses to automatically create tagged contacts in Systeme.io based on a computed wellness score.

---

## How It Works

```
User submits Typeform
       ↓
Typeform fires webhook to /webhook endpoint
       ↓
Server parses JSON payload
       ↓
Extracts email, name, and stress score
       ↓
Applies scoring logic → computes signal type tag
       ↓
POST request to Systeme.io REST API
       ↓
Contact created with tag applied ✓
```

Total time from form submission to tagged contact: **under 1 second**

---

## Tech Stack

- **Node.js + Express** — webhook server and routing
- **Axios** — outbound REST API calls to Systeme.io
- **dotenv** — secure environment variable management
- **Railway** — cloud deployment (24/7 uptime)
- **GitHub** — version control

---

## Project Structure

```
wellness-middleware/
├── server.js          # Main server — webhook route, parser, API call
├── .env.example       # Template for required environment variables
├── .gitignore         # Ensures .env is never pushed to GitHub
└── package.json       # Dependencies
```

---

## Webhook Payload Parsing

Typeform sends a nested JSON object when a form is submitted. The parser extracts answers by their `field.ref` — a unique reference name set on each question inside Typeform.

```js
function parseTypeform(payload) {
  const answers = payload.form_response.answers;

  const get = (ref) => answers.find(a => a.field.ref === ref);

  const email     = get('email_question')?.email;
  const firstName = get('first_name')?.text;
  const lastName  = get('last_name')?.text;
  const phone     = get('phone_number')?.phone_number;

  const stressScore = get('stress_level')?.number ?? 0;

  let signalType;
  if (stressScore >= 7)      signalType = 'high-stress';
  else if (stressScore >= 4) signalType = 'moderate';
  else                       signalType = 'low-stress';

  return { email, firstName, lastName, phone, signalType };
}
```

---

## Systeme.io API Integration

The middleware makes an authenticated POST request to the Systeme.io contacts API. Built-in fields (email, name, phone) are passed at the top level. Custom fields are passed inside the `fields` array.

```js
async function addToSysteme({ email, firstName, lastName, phone, signalType }) {
  await axios.post(
    'https://api.systeme.io/api/contacts',
    {
      email,
      firstName,
      lastName,
      phoneNumber: phone,
      fields: [{ slug: 'signal_type', value: signalType }],
      tags: [signalType]
    },
    {
      headers: {
        'X-API-Key': process.env.SYSTEME_API_KEY,
        'Content-Type': 'application/json'
      }
    }
  );
}
```

---

## Setup and Running Locally

**1. Clone the repo**
```bash
git clone https://github.com/YOUR_USERNAME/wellness-middleware.git
cd wellness-middleware
```

**2. Install dependencies**
```bash
npm install
```

**3. Set up environment variables**
```bash
cp .env.example .env
```
Open `.env` and add your Systeme.io API key.

**4. Run the server**
```bash
node server.js
```
Server runs on `http://localhost:3000`

**5. Test with ngrok**
```bash
ngrok http 3000
```
Use the ngrok URL as your Typeform webhook endpoint during local testing.

---

## Deployment

Deployed to [Railway](https://railway.app). Environment variables are set in the Railway dashboard under Variables — never in the codebase.

Any push to the main branch on GitHub triggers an automatic redeploy on Railway.

---

## Known Behaviours

- **Duplicate emails**: Systeme.io returns a 422 if the email already exists. The server catches this, logs it as `[SKIP]`, and returns a 200 to Typeform so no retry is triggered.
- **Invalid emails**: Systeme.io validates MX records. Fake domains like `example.com` are rejected. Use real email addresses for testing.
- **Custom fields**: Fields passed via `fields[].slug` must already exist in your Systeme.io account before the API call. Create them under Profile → Custom Fields first.

---

## Author

**Tioluwani Faminu**
Frontend Developer & API Integration Engineer
[LinkedIn](www.linkedin.com/in/tioluwani-faminu-7890293a4) · [Upwork](https://www.upwork.com/freelancers/~01b7a837d2fc1068d4)