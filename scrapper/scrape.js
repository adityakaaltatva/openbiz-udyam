const fs = require('fs');
const puppeteer = require('puppeteer');

(async () => {
  const url = 'https://udyamregistration.gov.in/UdyamRegistration.aspx';
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();

  await page.goto(url, {
    waitUntil: 'networkidle2',
    timeout: 0 // no navigation timeout
  });

  const schema = await page.evaluate(() => {
    // Helper to extract fields from a DOM root
    const extractFields = (root) => {
      const controls = [...root.querySelectorAll('input, select, textarea')];
      return controls
        .filter(el => el.type !== 'hidden')
        .map(el => {
          const id = el.id || el.name || '';
          const label = id
            ? (document.querySelector(`label[for="${id}"]`)?.innerText?.trim() || '')
            : '';
          const nearestLabel = label || el.closest('label')?.innerText?.trim() || '';
          return {
            id,
            name: el.name || id,
            label: nearestLabel,
            tag: el.tagName.toLowerCase(),
            type: el.type || (el.tagName.toLowerCase() === 'select' ? 'select' : 'text'),
            required: el.required || false,
            pattern: el.getAttribute('pattern') || '',
            maxlength: el.getAttribute('maxlength') || '',
            options: el.tagName.toLowerCase() === 'select'
              ? [...el.querySelectorAll('option')].map(o => ({
                  value: o.value,
                  label: o.textContent.trim()
                }))
              : undefined
          };
        });
    };

    // Manual schema for Step 1 & Step 2 based on Udyam site’s fields
    const manual = {
      step1: {
        title: 'Aadhaar Verification',
        fields: [
          { name: 'aadhaar', label: 'Aadhaar Number', type: 'tel', required: true, pattern: '^[2-9][0-9]{11}$', maxlength: '12' },
          { name: 'aadhaarName', label: 'Name as per Aadhaar', type: 'text', required: true },
          { name: 'mobile', label: 'Mobile (for OTP)', type: 'tel', required: true, pattern: '^[6-9][0-9]{9}$', maxlength: '10' },
          { name: 'otp', label: 'OTP', type: 'tel', required: false, maxlength: '6' }
        ]
      },
      step2: {
        title: 'PAN Validation',
        fields: [
          { name: 'pan', label: 'PAN', type: 'text', required: true, pattern: '^[A-Z]{5}[0-9]{4}[A-Z]$' },
          { name: 'pincode', label: 'PIN Code', type: 'tel', required: false, pattern: '^[1-9][0-9]{5}$', maxlength: '6' },
          { name: 'state', label: 'State', type: 'text', required: false },
          { name: 'city', label: 'City', type: 'text', required: false }
        ]
      }
    };

    return { sourceUrl: location.href, scrapedAt: new Date().toISOString(), schema: manual };
  });

  // Save to frontend schema folder
  const outDir = '../frontend/public/schema';
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(`${outDir}/udyam-schema.json`, JSON.stringify(schema.schema, null, 2));

  console.log(`✅ Saved schema to ${outDir}/udyam-schema.json`);
  await browser.close();
})();
