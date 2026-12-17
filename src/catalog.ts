import { links } from './sources'
export const initiatives = [
  {
    id: 'rainforest',
    name: 'Reviving the rainforest',
    org: 'Nature Conservation Foundation',
    state: 'Tamil Nadu',
    city: 'Valparai',
    lon: 76.956,
    lat: 10.327,
    image: 'trees3',
    tags: ['Forest conservation', 'Biodiversity'],
    text: 'Connect isolated rainforest fragments in the Anamalai Hills by raising native plants and restoring canopy in degraded patches.',
    impact:
      'The programme describes protection of about 1,075 hectares across 35 rainforest fragments.',
    action: 'Follow the field team’s work or ask about restoration support.',
    url: 'https://www.ncf-india.org/western-ghats/reviving-the-rainforest',
  },
  {
    id: 'koladi',
    name: 'Koladi Lake restoration',
    org: 'Environmentalist Foundation of India',
    state: 'Tamil Nadu',
    city: 'Chennai',
    lon: 80.13,
    lat: 13.08,
    image: 'lake2',
    tags: ['Water conservation', 'Community sustainability'],
    text: 'Explore efforts to restore an urban lake in the Chennai region and reconnect communities with wetland habitats.',
    impact:
      'Track restored water spread and shoreline habitat. No comparable outcome series is available here.',
    action: 'Check E.F.I.’s volunteer calendar for nearby clean-ups and lake walks.',
    url: 'https://indiaenvironment.org/project/koladi-lake/',
    join: 'https://indiaenvironment.org/',
  },
  {
    id: 'tigers',
    name: 'Trees for Tigers',
    org: 'Grow-Trees',
    state: 'Madhya Pradesh',
    city: 'Seoni',
    lon: 79.55,
    lat: 22.09,
    image: 'tiger0',
    tags: ['Afforestation', 'Biodiversity'],
    text: 'Restore habitat around Seoni through community planting, with an emphasis on wildlife movement outside protected areas.',
    impact:
      'Planting and survival are different measures. See the organiser’s project record for field updates.',
    action: 'Check the project page for current opportunities to support planting.',
    url: 'https://www.grow-trees.com/project/163/trees-for-tigers-seoni-madhya-pradesh-india',
  },
  {
    id: 'vcollect',
    name: 'V-Collect',
    org: 'SWaCH Pune',
    state: 'Maharashtra',
    city: 'Pune',
    lon: 73.856,
    lat: 18.52,
    image: 'air2',
    tags: ['Waste management', 'Community sustainability'],
    text: 'Keep reusable household goods in circulation through Pune’s waste picker cooperative and its municipal partnership.',
    impact:
      'Useful measures include participating households and quantities diverted from disposal. No total is asserted here.',
    action:
      'Check accepted goods and contact the cooperative about a collection in your neighbourhood.',
    url: 'https://swachcoop.com/initiatives/v-collect/',
  },
  {
    id: 'ganga',
    name: 'Rivers and Wetlands',
    org: 'WWF-India',
    state: 'Uttar Pradesh',
    city: 'Ganga basin',
    lon: 80.33,
    lat: 26.45,
    image: 'river0',
    tags: ['River restoration', 'Water conservation'],
    text: 'Learn how river flows, connected wetlands and responsible water use support people and wildlife in the Ganga basin.',
    impact:
      'River flow and freshwater species provide different evidence about habitat condition. Project-specific changes are unavailable here.',
    action: 'Explore the basin programme and its water-conservation campaign.',
    url: 'https://www.wwfindia.org/our_work/our_programmes/rivers_and_wetlands/',
    join: 'https://donate.wwfindia.org/support-water-conservation.php',
  },
  {
    id: 'solar',
    name: 'Community solar training',
    org: 'Barefoot College',
    state: 'Rajasthan',
    city: 'Tilonia',
    lon: 74.94,
    lat: 26.64,
    image: 'seed0',
    tags: ['Renewable energy', 'Community sustainability'],
    text: 'Learn about women training as solar engineers in Tilonia and returning to support lighting in their villages.',
    impact:
      'Training completions and working lighting systems are separate measures. This is a historical case study.',
    action: 'Read the programme account and check for current participation details.',
    url: 'https://barefootcollege.org/the-women-of-indias-barefoot-college-bring-light-to-remote-village/',
  },
]
export const stories = [
  {
    id: 'forest',
    image: 'hills',
    tag: 'Land & forests',
    headline: 'A growing forest total can hide local losses',
    intro:
      'Between the 2021 and 2023 assessments, India’s forest cover rose by 156.41 km². Within that small net gain, states moved in opposite directions.',
    finding:
      'Mizoram gained 241.73 km² while Madhya Pradesh lost 371.54 km². A change in mapped canopy alone cannot tell us which species are returning, or whether a wildlife corridor is intact.',
    method:
      'Subtract the comparable 2021 area from the 2023 area in the same Forest Survey of India table. State changes are net area differences. They cannot isolate gross deforestation or distinguish plantations from native forests.',
    action: 'Explore the Valparai restoration programme',
    to: '/projects/rainforest',
    source: links.forest,
    credit: 'Forest Survey of India · ISFR 2021 and 2023',
  },
  {
    id: 'water',
    image: 'lake2',
    tag: 'Water stress',
    headline: 'Where groundwater demand outpaces supply',
    intro:
      'India used 60.63% of its annual extractable groundwater resource in the 2025 assessment, up from 60.47% in 2024. A national ratio masks large local differences.',
    finding:
      'Punjab, Rajasthan and Haryana each recorded extraction above 100%. That means the assessed annual withdrawal exceeded the annual extractable resource. A state average cannot diagnose an individual well.',
    method:
      'CGWB divides annual extraction by annual extractable resource. We display published percentages to avoid rounding errors. Historical national figures come from the 2024 and 2025 assessments.',
    action: 'Discover local water conservation projects',
    to: '/projects?category=Water+conservation',
    source: links.water,
    credit: 'Central Ground Water Board · 2025',
  },
  {
    id: 'air',
    image: 'air0',
    tag: 'Air quality',
    headline: 'What a city’s air monitors can miss',
    intro:
      'A roadside sensor and a residential sensor can record different conditions on the same afternoon. Following the same station over time helps separate a real change from a change in coverage.',
    finding:
      'Select a station below to compare reporting days. A gap means the sensor has no valid record in this collection. A changing mix of reporting sites can move the average even when individual readings hold steady.',
    method:
      'The line is an arithmetic mean of available readings by Indian calendar day. Compare like pollutants and units. These selected stations cannot establish a citywide exposure level, a national mean or an AQI.',
    action: 'Inspect individual measurements',
    to: '/air-monitoring',
    source: links.archive,
    credit: 'OpenAQ · CPCB station observations',
  },
  {
    id: 'fire',
    image: 'trees2',
    tag: 'Satellite monitoring',
    headline: 'How to read a cluster of fire detections',
    intro:
      'A satellite can detect heat in several neighbouring pixels during one pass. A dense cluster might reflect one large heat source, agricultural burning or several distinct events.',
    finding:
      'Compare the days in the chart with the map. Differences in cloud cover and satellite overpass times affect the number of detections. Partial days at either end are especially difficult to compare.',
    method:
      'We group distinct NOAA-20 VIIRS detections by observation day in India. Repeated detections on separate passes remain separate. Fire radiative power is reported in megawatts.',
    action: 'Inspect detections and confidence',
    to: '/forest-fires',
    source: 'https://firms.modaps.eosdis.nasa.gov/active_fire/',
    credit: 'NASA FIRMS · VIIRS',
  },
  {
    id: 'land',
    image: 'land1',
    tag: 'Land degradation',
    headline: 'How much land is affected by degradation?',
    intro:
      'India’s 2018–19 assessment recorded 97.85 million hectares under land degradation. Rajasthan alone accounted for more than 21 million hectares.',
    finding:
      'A large affected area and a large fraction of the state are different questions. The atlas reports land across uses. It does not establish crop losses or attribute changes to climate alone.',
    method:
      'We show hectares from the ISRO atlas and compare national assessment periods. A hectare is 0.01 km². Missing states stay blank. Changes in classification may affect the comparison.',
    action: 'Explore land and forest records',
    to: '/land-and-forests?layer=land',
    source: links.land,
    credit: 'Space Applications Centre · ISRO',
  },
  {
    id: 'vegetation',
    image: 'tiger0',
    tag: 'Biodiversity',
    headline: 'What trees outside forests can tell us',
    intro:
      'The 2023 assessment places India’s tree cover outside mapped forest cover at 112,014.34 km². These trees contribute shade and habitat, including in cultivated landscapes.',
    finding:
      'Maharashtra reported 14,524.88 km² of tree cover. While canopy can help connect habitats, a mapped area cannot tell us whether animals use a corridor.',
    method:
      'The vegetation layer uses the ISFR tree cover category. Compare this with the forest cover change for the same state. Neither measure directly records biodiversity, vegetation health or NDVI.',
    action: 'Read about habitat work in Seoni',
    to: '/projects/tigers',
    source: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2100254&lang=2&reg=48',
    credit: 'ISFR · 2023 tree cover',
  },
]
