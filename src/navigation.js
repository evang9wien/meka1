import { getPermalink } from './utils/permalinks';

export const headerData = {
  links: [
    {
      text: 'Über uns',
      links: [
        {
          text: 'Leitbild',
          href: getPermalink('#leitbild'),
        },
        {
          text: 'Unser Pfarrer',
          href: getPermalink('#pfarrer'),
        },
        {
          text: 'Das Presbyterium',
          href: getPermalink('#presbyterium'),
        },
        {
          text: 'Lektor_innen',
          href: getPermalink('#lektoren'),
        },
        {
          text: 'Kinder- und Jugendreferentin',
          href: getPermalink('#jugendreferentin'),
        },
        {
          text: 'Kinder und Familien',
          href: getPermalink('#kinder'),
        },
        {
          text: 'Gewaltschutz',
          href: getPermalink('#gewaltschutz'),
        },
        {
          text: 'Unsere Adresse',
          href: getPermalink('#adresse'),
        },
        {
          text: 'Bilder aus der Messiaskapelle',
          href: getPermalink('/mekabilderpage'),
        },
        {
          text: 'Spenden',
          href: getPermalink('#spenden'),
        },
      ],
    },
    {
      text: 'Gottesdienste',
      links: [
        {
          text: 'Sonntags um 10',
          href: getPermalink('/gottesdienste'),
        },
        {
          text: 'Sonntags um 19 Uhr: OASE',
          href: getPermalink('/gottesdienste#oase'),
        },
        {
          text: 'Kindergottesdienste',
          href: getPermalink('/gottesdienste#kindergottesdienst'),
        },
        {
          text: 'Termine',
          href: getPermalink('/gottesdienste#termine'),
        },
        {
          text: 'Zum Nachhören',
          href: getPermalink('/nachhoeren'),
        },
      ],
    },
    {
      text: 'Angebote',

      links: [
        {
          text: 'Neu in der Gemeinde? Willkommen!',
          href: getPermalink('/angebote#neuindergemeinde'),
        },
        {
          text: 'Gemeindefreizeit 2027',
          href: getPermalink('/news/gemeindefreizeit2027'),
        },
        {
          text: 'Pfarrer2Go',
          href: getPermalink('/angebote#pfarrer2go'),
        },
        {
          text: 'Kirche Kunterbunt',
          href: getPermalink('/angebote#kirchekunterbunt'),
        },
        {
          text: 'Grätzloase in der Seegasse',
          href: getPermalink('/angebote#graetzloase'),
        },
        {
          text: 'Beziehungsweise Bibel',
          href: getPermalink('/angebote#beziehungsweisebibel'),
        },
        {
          text: 'Gemeindezeitung',
          href: getPermalink('/tag/impuls'),
        },
        {
          text: 'Newsletter',
          href: getPermalink('/newsletter'),
        },
      ],
    },

    {
      text: 'Kirche',
      href: '#',
      links: [
        {
          text: 'Taufe',
          href: getPermalink('/kirche#taufe'),
        },
        {
          text: 'Konfirmation',
          href: getPermalink('/kirche#konfirmation'),
        },
        {
          text: 'Hochzeit',
          href: getPermalink('/kirche#hochzeit'),
        },
        {
          text: 'Eintritt',
          href: getPermalink('/kirche#eintritt'),
        },
        {
          text: 'Gemeindewechsel',
          href: getPermalink('/kirche#gemeindewechsel'),
        },
        {
          text: 'Todesfall',
          href: getPermalink('/kirche#todesfall'),
        },
      ],
    },
    {
      text: 'Mitarbeiten',
      href: getPermalink('/termine'),
      links: [
        {
          text: 'Mitarbeiten',
          href: getPermalink('/mitarbeiten'),
        },
        {
          text: 'Kirchenservice',
          href: getPermalink('/kirchenservice'),
          links: [
            {
              text: 'Kirchenserviceplan',
              href: getPermalink('/kirchenservice/kirchenserviceFBpage'),
            },
            {
              text: 'Dienst eintragen',
              href: getPermalink('/kirchenservice/kirchenserviceeditFBpage'),
            },
          ],
        },
        {
          text: 'Combo',
          href: getPermalink('/combo'),
        },
      ],
    },
  ],
  actions: [{ text: 'Termine', href: getPermalink('/termine') }],
};

export const footerData = {
  links: [
    {
      title: 'Musik',
      links: [
        {
          text: 'Comboplan',
          href: getPermalink('/combo/comboplanFBpage'),
        },
        {
          text: 'Comboplan eintragen',
          href: getPermalink('/combo/comboplaneditFBpage'),
        },
        {
          text: 'Lieder für den Gottesdienst',
          href: getPermalink('/combo/comboliederauswahlFBpage'),
        },
        {
          text: 'Lieder für den Gottesdienst bearbeiten',
          href: getPermalink('/combo/comboliederauswahleditFBpage'),
        },
        {
          text: 'Lieder anlegen und bearbeiten',
          href: getPermalink('/combo/comboliedereditFBpage'),
        },

        {
          text: 'Liederliste gesamt',
          href: getPermalink('/combo/comboliederlisteFBpage'),
        },
        {
          text: 'Liederchronik',
          href: getPermalink('/combo/comboliederchronikFBpage'),
        },
        {
          text: 'Lieder-Hitliste',
          href: getPermalink('/combo/comboliederHitlisteFBpage'),
        },
        {
          text: 'Combo Statistik',
          href: getPermalink('/combo/combostatistikFBpage'),
        },
        {
          text: 'Termine neu anlegen',
          href: getPermalink('/combo/comboTerminNeuFBpage'),
        },
        {
          text: 'Benutzerverwaltung',
          href: getPermalink('/combo/adminUserspage'),
        },
      ],
    },
    {
      title: 'Kirchenservice',
      links: [
        {
          text: 'Kirchenserviceplan',
          href: getPermalink('/kirchenservice/kirchenserviceFBpage'),
        },
        {
          text: 'Dienst eintragen',
          href: getPermalink('/kirchenservice/kirchenserviceeditFBpage'),
        },
      ],
    },
    {
      title: 'Admin',
      links: [
        {
          text: 'Login',
          href: getPermalink('/combo/loginpage'),
        },
        {
          text: 'Logout',
          href: getPermalink('/combo/logoutFBpage'),
        },
        {
          text: 'Github',
          href: 'https://github.com/evang9wien/meka1',
        },
        {
          text: 'Firebase',
          href: 'https://console.firebase.google.com/',
        },
        {
          text: 'Cloudinary',
          href: 'https://cloudinary.com/',
        },
        {
          text: 'Lummi',
          href: 'https://www.lummi.ai/',
        },
        {
          text: 'Unsplash',
          href: 'https://unsplash.com/',
        },
        {
          text: 'EmailJS',
          href: 'https://emailjs.com/',
        },
        {
          text: 'Helloly',
          href: 'https://www.helloly.com/',
        },
        {
          text: 'AstroWind',
          href: 'https://github.com/onwidget/astrowind',
        },
        {
          text: 'Flowbite Svelte',
          href: 'https://flowbite-svelte.com/',
        },
        {
          text: 'Brevo',
          href: 'https://www.brevo.com/',
        },
      ],
    },
  ],
  secondaryLinks: [
    { text: 'Kontakt', href: getPermalink('/kontakt') },
    { text: 'Impressum', href: getPermalink('/impressum') },
    { text: 'DSGVO', href: getPermalink('/dsgvo') },
    { text: 'Cookies', href: getPermalink('/cookies') },
    { text: 'Newsletter', href: getPermalink('/newsletter') },
  ],
  socialLinks: [
    { ariaLabel: 'Instagram', icon: 'tabler:brand-instagram', href: 'https://www.instagram.com/pfarrerin.mini/' },
    { ariaLabel: 'Facebook', icon: 'tabler:brand-facebook', href: 'https://www.facebook.com/Messiaskapelle/' },
    { ariaLabel: 'Github', icon: 'tabler:brand-github', href: 'https://github.com/evang9wien/meka1' },
  ],
  footNote: `Evangelische Messiaskapelle, Pfarrgemeinde A.B. Wien Alsergrund © 2026<br/>1090 Wien, Seegasse 16a`,
};
