const express = require('express');
const axios = require('axios');
require('dotenv').config();

const app = express();
app.use(express.json());

function parseTypeform(payload) {
  const answers = payload.form_response.answers;

  // Helper to find answer by ref
  const get = (ref) => answers.find(a => a.field.ref === ref);

  const email      = get('email_question')?.email;
  const FirstName  = get('first_name')?.text;
  const lastName   = get('last_name')?.text;
  const Phone_number      = get('phone_number')?.phone_number;
  const City       = get('city')?.text;
  const country    = get('country')?.text;

  const stressScore = get('stress_level')?.number ?? 0;
  let signalType;
  if (stressScore >= 7) signalType = 'high-stress';
  else if (stressScore >= 4) signalType = 'moderate';
  else signalType = 'low-stress';

  return { email, FirstName: FirstName, lastName: lastName, Phone_number: Phone_number, city: City, country: country, signalType };
}

async function addToSysteme({ email, FirstName, lastName, Phone_number, city, country, signalType }) {
  await axios.post(
    'https://api.systeme.io/api/contacts',
    {
      email,
      firstName: FirstName,   // built-in field — goes at top level
      lastName: lastName,
      city: city,
      country: country,
      phoneNumber: Phone_number,
      fields: [
        { slug: 'signal_type', value: signalType }  // only custom fields go here
      ],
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

app.post('/webhook', async (req, res) => {
  try {
    const parsed = parseTypeform(req.body);
    await addToSysteme(parsed);
    console.log(`[NEW] Contact added: ${parsed.email} → ${parsed.signalType}`);
    res.status(200).json({ success: true });

  } catch (err) {
    const detail = err.response?.data?.detail || '';

    // Duplicate email — not a real crash, just log and move on
    if (detail.toLowerCase().includes('already exists') || 
        err.response?.status === 422) {
      console.log(`[SKIP] ${req.body?.form_response?.answers?.find(a=>a.type==='email')?.email} already exists in Systeme.io — skipped`);
      return res.status(200).json({ skipped: true, reason: 'duplicate email' });
    }

    // Any other real error
    console.error('[ERROR]', err.response?.data || err.message);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

app.listen(3000, () => {
  console.log('Server running on port 3000');
});