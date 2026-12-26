/**
 * Single media manifest for BRIGHT Door Step Car Wash.
 * Private design references (desktop/mobile walkthroughs, Bright-Mobile.png, 4K Originals) are excluded.
 */
export const MEDIA = {
  heroDesktopVideo: '/media/hero.mp4',
  heroDesktopPoster: '/media/hero.webp',
  heroMobileVideo: '/media/hero-mobile.mp4',
  heroMobilePoster: '/media/hero-mobile.webp',
  details: [
    {
      id: 'foam',
      src: '/media/foam.webp',
      alt: 'Hand washing a soapy car window beside the side mirror with a yellow sponge',
      label: 'Foam Wash',
      caption: 'A soft sponge lifts road dust from the body, glass, and mirrors.',
    },
    {
      id: 'exterior',
      src: '/media/exterior.webp',
      alt: 'Pressure spray rinsing the bonnet and windscreen of a black car',
      label: 'Pressure Rinse',
      caption: 'Fresh water clears foam and grit from the bonnet and windscreen.',
    },
    {
      id: 'interior',
      src: '/media/interior.webp',
      alt: 'Hand wiping the top of a wet car windscreen with a dark cloth',
      label: 'Hand Finish',
      caption: 'The windscreen, glass, and roof line are wiped down by hand.',
    },
  ],
  processPoster: '/media/rinse.webp',
  gallery: [
    { src: '/media/foam.webp', alt: 'Yellow sponge washing a foamed side window and mirror', title: 'Foam Hand Wash', tag: 'Exterior' },
    { src: '/media/wheel.webp', alt: 'Soft brush cleaning the spokes of a car wheel', title: 'Wheel & Tyre Care', tag: 'Wheels' },
    { src: '/media/exterior.webp', alt: 'Pressure spray over the bonnet of a black car', title: 'Pressure Rinse', tag: 'Rinse' },
    { src: '/media/rinse.webp', alt: 'Wet roof and windscreen of a black car after rinsing', title: 'Rinsed Glass', tag: 'Glass' },
    { src: '/media/cabin.webp', alt: 'Headlights of a black car in rinse mist', title: 'Front-End Rinse', tag: 'Detailing' },
  ],
  floating: {
    main: { src: '/media/foam.webp', alt: 'Yellow sponge washing a foamed side window and mirror' },
    leftTop: { src: '/media/cabin.webp', alt: 'Headlights of a black car in rinse mist' },
    rightTop: { src: '/media/wheel.webp', alt: 'Brush cleaning a car wheel' },
    leftBottom: { src: '/media/exterior.webp', alt: 'Pressure rinse over a car bonnet' },
    rightBottom: { src: '/media/interior.webp', alt: 'Hand wiping the top of a car windscreen' },
  },
  attribution: '© BRIGHT Door Step Car Wash · Mehsana, Gujarat',
} as const;

export const BUSINESS_FALLBACK = {
  companyName: 'BRIGHT Door Step Car Wash',
  city: 'Mehsana',
  state: 'Gujarat',
  phone: '+91 99247 27716',
  telHref: 'tel:+919924727716',
  whatsappHref: 'https://wa.me/919924727716',
  instagram: '@bright_car_07',
  instagramHref: 'https://www.instagram.com/bright_car_07/',
} as const;
