/**
 * GOibex Field Guide. Editorial, general guidance only. Anything that changes with
 * season or administration (permits, closures, fuel, rules) is framed as "check
 * locally" rather than stated as current fact, because we cannot keep it live.
 */
export type GuideBlock =
  | { type: "p"; text: string }
  | { type: "h"; text: string }
  | { type: "list"; items: string[] }
  | { type: "note"; text: string };

export interface GuideArticle {
  slug: string;
  title: string;
  dek: string;
  kicker: string;
  minutes: number;
  image: string;
  imageAlt: string;
  body: GuideBlock[];
}

export const FIELD_GUIDE: GuideArticle[] = [
  {
    slug: "choosing-your-vehicle",
    kicker: "Before you book",
    title: "Which vehicle suits your Manali trip?",
    dek: "Town errands, pine-forest loops or a long day towards the passes ask for different machines. Here's how to choose.",
    minutes: 4,
    image: "/images/destination-himachal-valley.jpg",
    imageAlt: "A winding mountain road below snowy peaks near Jispa, Himachal Pradesh",
    body: [
      { type: "p", text: "Manali's roads range from narrow lanes in Old Manali and Vashisht to the climbing highway north of town. The right vehicle depends less on bravado and more on where you'll actually spend the day, who's coming, and how comfortable you are on steep, sometimes broken surfaces." },
      { type: "h", text: "Scooters: for town and short hops" },
      { type: "p", text: "An automatic scooter is the easiest way to move between Mall Road, Old Manali, Vashisht and Hadimba Temple. Parking is simpler, the lanes are narrow, and you won't miss the extra power on short trips. Long climbs with a pillion and luggage are where scooters start to struggle." },
      { type: "h", text: "Motorcycles: for longer days" },
      { type: "p", text: "A touring motorcycle is the classic choice for full-day rides out of the valley. Look at the engine size and the partner's listed features: a bike built for touring is more comfortable over long, uneven stretches. Only book one if you're an experienced rider; mountain roads are not the place to learn." },
      { type: "h", text: "Cars: for families and luggage" },
      { type: "p", text: "A self-drive car keeps everyone warm and dry and carries bags. Hatchbacks are easier to place on narrow roads; check the seat count on the listing against your group." },
      { type: "h", text: "SUVs and 4×4: only if the listing says so" },
      { type: "p", text: "Ground clearance helps on rough patches, but four-wheel drive is a specific feature. GOibex only shows the 4×4 tag when the partner lists it. If snow or unpaved surfaces are in your plans, filter for 4×4 and confirm with the partner before you go." },
      { type: "note", text: "No vehicle makes a closed road open. Permits, weather and the authorities decide where you can go on a given day." },
    ],
  },
  {
    slug: "riding-at-altitude",
    kicker: "On the road",
    title: "Riding and driving at altitude",
    dek: "Thin air affects you and your engine. A few habits make high-altitude days safer and more enjoyable.",
    minutes: 5,
    image: "/images/destination-himalayan-pass.jpg",
    imageAlt: "A motorcycle on a road over a high Himalayan pass",
    body: [
      { type: "p", text: "Manali sits at around 2,000 metres, and the roads north climb much higher. Altitude changes how your body copes and how vehicles behave, so plan for it rather than discovering it halfway up." },
      { type: "h", text: "Look after yourself" },
      { type: "list", items: [
        "Give yourself a day or two in Manali before going much higher.",
        "Headache, nausea, dizziness or unusual breathlessness can be signs of altitude sickness. Don't push on: turn back and descend.",
        "Drink water through the day and keep alcohol for after the ride.",
        "Start early. Weather in the mountains often turns in the afternoon.",
      ] },
      { type: "h", text: "Dress for four seasons" },
      { type: "p", text: "A warm morning in town can be freezing a thousand metres up. Carry layers, waterproofs and gloves, even in summer. On a motorcycle, proper riding gear matters more than usual." },
      { type: "h", text: "Know your vehicle" },
      { type: "list", items: [
        "Engines have less power in thin air; expect slower climbs, especially loaded or two-up.",
        "Use engine braking on long descents instead of riding the brakes.",
        "Fill the tank before leaving town. Fuel stations can be far apart on mountain routes, so plan stops before you set off.",
        "Check tyres, brakes and lights with the partner at pickup.",
      ] },
      { type: "note", text: "This is general guidance, not medical advice. If you have a health condition, talk to a doctor before travelling to high altitude." },
    ],
  },
  {
    slug: "permits-and-road-status",
    kicker: "Plan ahead",
    title: "Permits, passes and road status",
    dek: "Some of the most famous roads near Manali need a permit or close for long stretches of the year. Here's how to plan around that.",
    minutes: 4,
    image: "/images/landing/scroll-3.jpg",
    imageAlt: "A high mountain road lined with snow",
    body: [
      { type: "p", text: "The roads around Manali are governed by the seasons and by the local administration. What was open last week may not be open tomorrow, so treat any guide, this one included, as a starting point, not the final word." },
      { type: "h", text: "Permits" },
      { type: "p", text: "Certain routes, Rohtang Pass among them, have required a permit issued by the local administration, often with a daily cap on vehicles. Rules, fees and who needs a permit change over time. Check the current official requirements before you plan a day around one of these roads." },
      { type: "h", text: "Seasonal closures" },
      { type: "p", text: "High passes close for snow for part of the year and can close at short notice for weather, landslides or maintenance. Opening dates vary from year to year." },
      { type: "h", text: "Where to check" },
      { type: "list", items: [
        "The local administration and police for permits, closures and advisories.",
        "Your rental partner. They see the conditions daily and know what their vehicles are suited to.",
        "Your rental terms. Some partners restrict where their vehicles may be taken.",
      ] },
      { type: "note", text: "GOibex does not publish live road status and makes no claim that any road is open. Always confirm locally on the day." },
    ],
  },
  {
    slug: "pickup-day-checklist",
    kicker: "Pickup day",
    title: "Pickup day: what to bring, what to check",
    dek: "Ten minutes at the counter protects your deposit and starts the trip right.",
    minutes: 3,
    image: "/images/landing/viewfinder-2.jpg",
    imageAlt: "A rider's-eye view over a motorcycle's handlebars into mountain fog",
    body: [
      { type: "p", text: "Every GOibex booking ends at a partner's counter, or at your hotel if you chose delivery. Here's how pickup works and what protects you." },
      { type: "h", text: "Bring" },
      { type: "list", items: [
        "Your original driving licence: the one whose number you entered when booking.",
        "A government photo ID.",
        "Your rental pass from your GOibex account, on your phone or printed.",
      ] },
      { type: "h", text: "Check, together with the partner" },
      { type: "list", items: [
        "Walk round the vehicle and photograph any existing scratches, dents or wear.",
        "Agree the fuel level and odometer reading and make sure they're recorded.",
        "Test brakes, lights, horn and indicators. On a motorcycle, check the chain and tyres.",
        "Ask about helmets, spare keys, and who to call if something goes wrong.",
      ] },
      { type: "h", text: "At return" },
      { type: "p", text: "The same check happens in reverse. Your deposit comes back after it, minus only charges you've been shown evidence for. If you disagree with anything, open a case from your booking in your account." },
    ],
  },
  {
    slug: "return-day-and-your-deposit",
    kicker: "Return day",
    title: "Return day: getting your deposit back",
    dek: "What the partner checks, what can be deducted, and what to do if you disagree.",
    minutes: 3,
    image: "/images/destination-himalayan-pass.jpg",
    imageAlt: "A high Himalayan pass under broken cloud",
    body: [
      { type: "p", text: "GOibex holds your deposit for the whole rental. The partner can ask for part of it, but can't take it." },
      { type: "h", text: "Before you go back" },
      { type: "list", items: [
        "Refuel to the level the listing asks for. Your booking shows the fuel policy.",
        "Leave time for traffic on the last stretch. If you'll be late, call the partner early.",
        "Check for your belongings, and return every helmet, key and document you were given.",
      ] },
      { type: "h", text: "At the counter" },
      { type: "p", text: "The partner photographs the vehicle and records the odometer and fuel again. Go through it together, and compare any mark with your pickup photos." },
      { type: "h", text: "What happens next" },
      { type: "list", items: [
        "No deductions: the whole deposit is sent back to the way you paid. Your bank decides how quickly it shows.",
        "A deduction: you see the amount, the reason and any photos in your booking, and choose to accept or dispute it.",
        "A dispute: the part nobody disputes is returned while GOibex compares both records and decides the rest.",
      ] },
      { type: "note", text: "Extra kilometres and late return are worked out from the recorded readings and the rates on the listing." },
    ],
  },
  {
    slug: "driving-mountain-roads",
    kicker: "Behind the wheel",
    title: "Driving mountain roads for the first time",
    dek: "Habits that make narrow, steep and busy roads calmer for everyone.",
    minutes: 4,
    image: "/images/destination-himachal-valley.jpg",
    imageAlt: "A green Himachal valley with mountains behind it",
    body: [
      { type: "p", text: "Hill roads are slower than the map suggests. Plan by hours, not kilometres, and aim to arrive before dark." },
      { type: "h", text: "Going up and coming down" },
      { type: "list", items: [
        "Use a low gear downhill so the engine holds your speed. Riding the brakes can overheat them.",
        "Give way to vehicles climbing when the road is too narrow for two.",
        "Sound a short horn before blind bends, and expect someone coming the other way.",
      ] },
      { type: "h", text: "Around other people" },
      { type: "list", items: [
        "Overtake only where you can see the whole stretch you need.",
        "Stop at proper pull-offs, never on a bend, however good the view is.",
        "Slow down for animals, walkers and roadworks. They are often just past the corner.",
      ] },
      { type: "h", text: "When the weather turns" },
      { type: "p", text: "Rain loosens rocks, and shaded corners can hold ice well after sunrise. If a road is closed or locals tell you to wait, wait." },
      { type: "note", text: "Conditions change by the hour. Ask your rental partner or the local police before you set out. In an emergency, call 112." },
    ],
  },
];

export function getGuide(slug: string) {
  return FIELD_GUIDE.find((a) => a.slug === slug) ?? null;
}
