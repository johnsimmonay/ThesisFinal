// Web entry point.
// - Phones (and the iframe below) get the app full-screen.
// - Wide screens get a showcase page: a short project summary beside the app in a phone frame.
import { AppRegistry } from 'react-native';
import ioniconsFont from 'react-native-vector-icons/Fonts/Ionicons.ttf';
import logo from '../assets/mobile_app.png';
import App from '../App';

const fontStyle = document.createElement('style');
fontStyle.textContent = `@font-face { font-family: 'Ionicons'; src: url(${ioniconsFont}) format('truetype'); font-display: block; }`;
document.head.appendChild(fontStyle);

const params = new URLSearchParams(window.location.search);
const inFrame = window.self !== window.top;
const wideScreen = window.matchMedia('(min-width: 960px)').matches;

if (!inFrame && wideScreen && !params.has('app')) {
  renderShowcase();
} else {
  AppRegistry.registerComponent('LabelCheck', () => App);
  AppRegistry.runApplication('LabelCheck', {
    rootTag: document.getElementById('root'),
  });
}

function renderShowcase() {
  const repoUrl = process.env.REPO_URL;
  const stack = [
    'React Native + TypeScript',
    'react-native-web',
    'Node.js / Express',
    'PostgreSQL + Sequelize',
    'OCR: Google Cloud Vision / Tesseract.js',
    'Leaflet + OpenStreetMap',
    'JWT auth, role-based access',
  ];
  const style = document.createElement('style');
  style.textContent = `
    .sc { display: grid; grid-template-columns: minmax(320px, 520px) auto; gap: 64px; align-items: center;
          justify-content: center; min-height: 100vh; width: 100%; padding: 40px; box-sizing: border-box;
          background: radial-gradient(1200px 600px at 10% 0%, #e0e7ff 0%, rgba(224,231,255,0) 60%), #f8fafc; color: #0f172a; }
    .sc-brand { display: flex; align-items: center; gap: 12px; font-weight: 700; font-size: 18px; }
    .sc-brand img { width: 40px; height: 40px; border-radius: 10px; }
    .sc h1 { font-size: 40px; line-height: 1.1; letter-spacing: -0.02em; margin: 24px 0 16px; }
    .sc p { font-size: 17px; line-height: 1.6; color: #334155; margin: 0 0 16px; }
    .sc-verdicts { display: flex; gap: 8px; flex-wrap: wrap; margin: 4px 0 24px; }
    .sc-pill { font-size: 13px; font-weight: 600; color: #fff; padding: 4px 10px; border-radius: 999px; }
    .sc h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; color: #64748b; margin: 28px 0 10px; }
    .sc ol { margin: 0; padding-left: 20px; color: #334155; line-height: 1.8; font-size: 15px; }
    .sc-stack { display: flex; flex-wrap: wrap; gap: 8px; }
    .sc-chip { font-size: 13px; padding: 6px 10px; border-radius: 8px; background: #fff; border: 1px solid #e2e8f0; color: #1e293b; }
    .sc-links { display: flex; gap: 12px; margin-top: 28px; }
    .sc-btn { display: inline-flex; align-items: center; gap: 8px; padding: 12px 18px; border-radius: 10px; font-weight: 600;
              font-size: 15px; text-decoration: none; }
    .sc-btn.primary { background: #4f46e5; color: #fff; }
    .sc-btn.secondary { background: #fff; color: #4f46e5; border: 1px solid #c7d2fe; }
    .sc-btn:focus-visible { outline: 3px solid #a5b4fc; outline-offset: 2px; }
    .sc-note { font-size: 13px !important; color: #64748b !important; margin-top: 20px !important; }
    .sc-phone { width: 390px; height: min(844px, calc(100vh - 80px)); border-radius: 44px; padding: 12px; background: #0f172a;
                box-shadow: 0 30px 60px -20px rgba(15,23,42,0.45), 0 0 0 1px rgba(15,23,42,0.08); }
    .sc-phone iframe { width: 100%; height: 100%; border: 0; border-radius: 34px; background: #f8fafc; }
  `;
  document.head.appendChild(style);

  const root = document.getElementById('root');
  root.innerHTML = `
    <main class="sc">
      <section>
        <div class="sc-brand"><img src="${logo}" alt="" />LabelCheck</div>
        <h1>Is this snack allowed in a school canteen?</h1>
        <p>LabelCheck reads a food's nutrition label with OCR and rates it against the Philippine
           Department of Education's healthy food guidelines (DepEd Order No. 13, s. 2017).</p>
        <div class="sc-verdicts" aria-label="Possible results">
          <span class="sc-pill" style="background:#047857">Always available</span>
          <span class="sc-pill" style="background:#b45309">Sometimes available</span>
          <span class="sc-pill" style="background:#b91c1c">Not allowed</span>
        </div>
        <p>Schools track what they sell, guests can report products, and a superadmin sees every school's results on a map.</p>
        <h2>Try it in 30 seconds</h2>
        <ol>
          <li>Tap <strong>Continue as Guest</strong>, or sign in as a demo school admin or superadmin.</li>
          <li>Open <strong>Scan</strong> and pick a sample label (or upload a photo of a real one).</li>
          <li>See the rating, which nutrient caused it, and the DepEd limits.</li>
        </ol>
        <h2>Built with</h2>
        <div class="sc-stack">${stack
          .map(s => `<span class="sc-chip">${s}</span>`)
          .join('')}</div>
        <div class="sc-links">
          <a class="sc-btn primary" href="${repoUrl}" target="_blank" rel="noopener">View source on GitHub</a>
          <a class="sc-btn secondary" href="?app" >Open full screen</a>
        </div>
        <p class="sc-note">All schools and scans in this demo are fictional. The free-tier server sleeps when idle,
           so the first request can take up to a minute.</p>
      </section>
      <div class="sc-phone"><iframe src="?app" title="LabelCheck app"></iframe></div>
    </main>`;
}
