import type { UploadedCampusMedia } from '../types/campus';

/**
 * Real photographs uploaded by the user for Shetty Institute of Technology, Kusnur.
 */
export const UPLOADED_CAMPUS_MEDIA: UploadedCampusMedia[] = [
  {
    id: 'sat-ref-1',
    title: 'Campus Satellite Overview',
    category: 'satellite_reference',
    src: '/assets/campus/campus-satellite-screenshot.jpg',
    filename: 'campus-satellite-screenshot.jpg',
    description:
      'Uploaded satellite view showing Shetty Inst Ave and Shetty Institute of Technology campus buildings.',
  },
  {
    id: 'ext-front-1',
    title: 'Main Building Front Exterior',
    category: 'exterior',
    src: '/assets/campus/main-building-front.jpg',
    filename: 'main-building-front.jpg',
    description:
      'Front entrance facade of Shetty Institute of Technology featuring the central curved entrance hall.',
  },
  {
    id: 'ext-parking-1',
    title: 'Main Building & Parking Area',
    category: 'exterior',
    src: '/assets/campus/main-building-parking.jpg',
    filename: 'main-building-parking.jpg',
    description:
      'Side-angle view of the main building entrance portico and two-wheeler/car parking zone.',
  },
  {
    id: 'court-overview-1',
    title: 'Central Courtyard & Stage',
    category: 'courtyard',
    src: '/assets/campus/courtyard-overview.webp',
    filename: 'courtyard-overview.webp',
    description:
      'Inner courtyard lawn, stone walkway, flag-hoisting stage, and multi-floor classroom corridors.',
  },
  {
    id: 'court-wide-1',
    title: 'Central Courtyard Wide View',
    category: 'courtyard',
    src: '/assets/campus/courtyard-wide.jpg',
    filename: 'courtyard-wide.jpg',
    description:
      'Wide view of the inner academic block courtyard and central staircase access.',
  },
  {
    id: 'court-portrait-1',
    title: 'Courtyard Walkway & Facade',
    category: 'courtyard',
    src: '/assets/campus/courtyard-portrait.jpg',
    filename: 'courtyard-portrait.jpg',
    description:
      'Vertical view of the courtyard tiled pathway leading to the central staircase block.',
  },
];
