import type { LineId } from '@/lib/metro';

export type SceneId =
  | 'arrival'
  | 'nandi'
  | 'hebbal'
  | 'vidhana'
  | 'purple'
  | 'market'
  | 'lalbagh'
  | 'lakes'
  | 'buses'
  | 'yellow'
  | 'night';

export interface Card {
  kn: string;
  name: string;
  text: string;
  /** A page with more about it. */
  more?: { href: string; text: string };
  photo?: string;
  alt?: string;
  line?: LineId;
}

export interface Scene {
  id: SceneId;
  /** On the strip map at the bottom. */
  stop: string;
  /** How you get there from the stop before. */
  by: 'air' | 'road' | LineId;
  cards: readonly Card[];
}

/** One day in the city, from sunrise to night. Every fact here is also on the page of the place, with its source. */
export const scenes: readonly Scene[] = [
  {
    id: 'nandi',
    stop: 'Nandi Hills',
    by: 'air',
    cards: [
      {
        kn: 'ನಂದಿ ಬೆಟ್ಟ',
        name: 'Nandi Hills',
        text: 'The day starts on a hill 44 km north. In the cold months the plain below fills with mist, and for a while there is no city at all.',
        more: { href: '/places/nandi-hills', text: 'About Nandi Hills' },
        photo: 'nandi-hills',
        alt: 'Morning light over Nandi Hills',
      },
    ],
  },
  {
    id: 'hebbal',
    stop: 'Hebbal',
    by: 'road',
    cards: [
      {
        kn: 'ಹೆಬ್ಬಾಳ',
        name: 'Hebbal',
        text: 'Down the airport road, and over the flyover that every north Bengalurean knows too well. The lake beside it was here first. People were already storing water in this valley about 1,300 years ago.',
        more: { href: '/places/hebbal-lake', text: 'About Hebbal Lake' },
        photo: 'hebbal-lake',
        alt: 'Hebbal Lake, with water plants and trees along the shore',
      },
      {
        kn: 'ಬೆಂಗಳೂರು ಅರಮನೆ',
        name: 'Bengaluru Palace',
        text: 'Then, behind the trees, a Tudor castle. It was built in the 1870s for a boy who would be Maharaja of Mysore.',
        more: { href: '/places/bangalore-palace', text: 'About the palace' },
        photo: 'bangalore-palace',
        alt: 'The towers of Bengaluru Palace, covered in creepers',
      },
    ],
  },
  {
    id: 'vidhana',
    stop: 'Vidhana Soudha',
    by: 'road',
    cards: [
      {
        kn: 'ವಿಧಾನಸೌಧ',
        name: 'Vidhana Soudha',
        text: 'Nine o’clock, and the state goes to work. The granite is Karnataka’s own. Over the door it says “Government work is God’s work”. Now look down: there is a metro station under the lawn.',
        more: { href: '/places/vidhana-soudha', text: 'About Vidhana Soudha' },
        photo: 'vidhana-soudha',
        alt: 'Vidhana Soudha lit up in the evening',
      },
    ],
  },
  {
    id: 'purple',
    stop: 'MG Road',
    by: 'purple',
    cards: [
      {
        kn: 'ನೇರಳೆ ಮಾರ್ಗ',
        name: 'Purple Line',
        line: 'purple',
        text: 'You’re on the Purple Line, 43 km from Challaghatta to Whitefield. Under the middle of the city it runs in tunnels. Next station, Cubbon Park.',
        more: { href: '/metro', text: 'All four lines' },
      },
      {
        kn: 'ಎಂ. ಜಿ. ರಸ್ತೆ',
        name: 'MG Road',
        line: 'purple',
        text: 'Up into the light. The city’s first metro trains left from here on 20 October 2011. On the left is the old parade ground. On the right are the shops of what used to be called South Parade.',
        more: { href: '/places/mg-road', text: 'About MG Road' },
        photo: 'mg-road',
        alt: 'MG Road with the metro viaduct beside it',
      },
    ],
  },
  {
    id: 'market',
    stop: 'KR Market',
    by: 'road',
    cards: [
      {
        kn: 'ಕೆ. ಆರ್. ಮಾರುಕಟ್ಟೆ',
        name: 'KR Market',
        text: 'Come before sunrise for the flowers. All day there are vegetables below, dry goods above, and tools on the top floor. The ground was once a water tank, and then a battlefield.',
        more: { href: '/places/kr-market', text: 'About KR Market' },
        photo: 'kr-market',
        alt: 'Baskets of marigold and chrysanthemum at KR Market, seen from above',
      },
      {
        kn: 'ಹಸಿರು ಮಾರ್ಗ',
        name: 'Green Line',
        line: 'green',
        text: 'South on the Green Line, out of the tunnel at National College. Get off here for a dosa at Vidyarthi Bhavan and for the Bull Temple, which is as old as the city.',
        more: { href: '/places/vidyarthi-bhavan', text: 'About the dosa' },
        photo: 'vidyarthi-bhavan',
        alt: 'The door of Vidyarthi Bhavan under its Kannada sign',
      },
    ],
  },
  {
    id: 'lalbagh',
    stop: 'Lalbagh',
    by: 'green',
    cards: [
      {
        kn: 'ಲಾಲ್‌ಬಾಗ್',
        name: 'Lalbagh',
        text: 'Hyder Ali began this garden in 1760. The Glass House came later, its iron cast in Glasgow. Twice a year it fills with flowers and half the city queues to see them.',
        more: { href: '/places/lalbagh', text: 'About Lalbagh' },
        photo: 'lalbagh',
        alt: 'The Glass House in Lalbagh',
      },
      {
        kn: '೧೫೩೭',
        name: '1537',
        text: 'That’s when Kempe Gowda founded his town of mud walls. His line later set four watchtowers around it, to mark where Bengaluru ends. All four still stand. The city didn’t stop.',
        more: { href: '/places/kempegowda-tower', text: 'About the four towers' },
        photo: 'kempegowda-tower',
        alt: 'The Kempegowda tower on the rock in Lalbagh',
      },
    ],
  },
  {
    id: 'lakes',
    stop: 'Halasuru',
    by: 'road',
    cards: [
      {
        kn: 'ಕೆರೆಗಳ ಊರು',
        name: 'City of lakes',
        text: 'There’s no big river here. So people dammed the shallow valleys, one lake spilling into the next, all the way down. This one, Halasuru, is fifty hectares of sky in the middle of town.',
        more: { href: '/places/halasuru-lake', text: 'About Halasuru Lake' },
        photo: 'halasuru-lake',
        alt: 'Halasuru Lake with its islands',
      },
    ],
  },
  {
    id: 'buses',
    stop: 'Everywhere',
    by: 'air',
    cards: [
      {
        kn: 'ಮನೆಗೆ ಹೋಗೋಣ',
        name: 'Going home',
        text: 'Every line that glows is a bus route. BMTC’s weekday timetable has 62,794 trips on 4,987 routes. At the busiest minute almost 5,000 buses are out at once.',
        more: { href: '/explore?ride=bus', text: 'Get on a bus' },
      },
    ],
  },
  {
    id: 'yellow',
    stop: 'Electronic City',
    by: 'yellow',
    cards: [
      {
        kn: 'ಹಳದಿ ಮಾರ್ಗ',
        name: 'Yellow Line',
        line: 'yellow',
        text: 'The newest way to the software companies. The Yellow Line opened in August 2025. Its trains are built to drive themselves, though for now someone still sits at the front. It runs to where one man planned India’s Silicon Valley, on farmland, in 1978.',
        more: { href: '/places/electronic-city', text: 'About Electronic City' },
        photo: 'electronic-city',
        alt: 'Offices in Electronic City',
      },
    ],
  },
  {
    id: 'night',
    stop: 'Night',
    by: 'air',
    cards: [
      {
        kn: 'ಶುಭ ರಾತ್ರಿ',
        name: 'Good night',
        text: 'That was one day. Each light down there is somebody’s window, and nearly all of it stands where it really stands. Now it’s yours to walk through.',
      },
    ],
  },
];
