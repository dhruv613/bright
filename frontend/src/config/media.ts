/**
 * Single media manifest for BRIGHT Door Step Car Wash.
 * All clips and extracted stills derive from the approved Pexels wash footage
 * documented in `video and photos/SOURCES.md`. Private design references
 * (desktop/mobile walkthroughs, Bright-Mobile.png, 4K Originals) are excluded.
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
      label: 'Sample work',
      caption: 'Foam hand wash: a soft sponge lifts road dust from the glass and mirrors.',
    },
    {
      id: 'exterior',
      src: '/media/exterior.webp',
      alt: 'Pressure spray rinsing the bonnet and windscreen of a black car',
      label: 'Sample work',
      caption: 'Rinse: fresh water clears foam and grit from the bonnet and windscreen.',
    },
    {
      id: 'interior',
      src: '/media/interior.webp',
      alt: 'Hand wiping the top of a wet car windscreen with a dark cloth',
      label: 'Sample work',
      caption: 'Finish: the windscreen and roof line are wiped down by hand.',
    },
  ],
  processPoster: '/media/rinse.webp',
  gallery: [
    { src: '/media/foam.webp', alt: 'Yellow sponge washing a foamed side window and mirror', title: 'Foam Hand Wash', tag: 'Sample work' },
    { src: '/media/wheel.webp', alt: 'Soft brush cleaning the spokes of a car wheel', title: 'Wheel & Tyre Care', tag: 'Sample work' },
    { src: '/media/exterior.webp', alt: 'Pressure spray over the bonnet of a black car', title: 'Pressure Rinse', tag: 'Sample work' },
    { src: '/media/rinse.webp', alt: 'Wet roof and windscreen of a black car after rinsing', title: 'Rinsed Glass', tag: 'Sample work' },
    { src: '/media/cabin.webp', alt: 'Headlights of a black car in rinse mist', title: 'Front-End Rinse', tag: 'Sample work' },
  ],
  floating: {
    main: { src: '/media/foam.webp', alt: 'Yellow sponge washing a foamed side window and mirror' },
    leftTop: { src: '/media/cabin.webp', alt: 'Headlights of a black car in rinse mist' },
    rightTop: { src: '/media/wheel.webp', alt: 'Brush cleaning a car wheel' },
    leftBottom: { src: '/media/exterior.webp', alt: 'Pressure rinse over a car bonnet' },
    rightBottom: { src: '/media/interior.webp', alt: 'Hand wiping the top of a car windscreen' },
  },
  attribution:
    'Illustrative footage and sample stills from Pexels (Tima Miroshnichenko), prepared for service preview only.',
} as const;

export const BUSINESS_FALLBACK = {
  companyName: 'BRIGHT Door Step Car Wash',
  city: 'Mehsana',
  state: 'Gujarat',
  phone: '+91 91574 90456',
  telHref: 'tel:+919157490456',
  whatsappHref: 'https://wa.me/919157490456',
  instagram: '@bright_car_07',
  instagramHref: 'https://www.instagram.com/bright_car_07/',
} as const;
