const flyers = [
  { country: 'Canada', stores: [
    ['Real Canadian Superstore', 'https://www.realcanadiansuperstore.ca/en/print-flyer'],
    ['Walmart Canada', 'https://www.walmart.ca/en/flyer'],
  ] },
  { country: 'United States', stores: [
    ['Kroger', 'https://www.kroger.com/weeklyad'],
    ['Target', 'https://www.target.com/weekly-ad'],
  ] },
];

export default function WeeklyFlyers() {
  return <section aria-labelledby="flyer-title" className="mx-auto my-6 max-w-6xl rounded-3xl border border-slate-200 bg-white p-6 text-[#07194c] shadow-sm">
    <h2 id="flyer-title" className="text-2xl font-black">Check this week’s store flyers</h2>
    <p className="mt-2">Open a retailer’s flyer and choose your local store. Check the dates and package sizes before comparing prices. These offers haven’t been verified by Cart Snag.</p>
    <div className="my-5 grid gap-4 sm:grid-cols-2">
      {flyers.map(({country,stores}) => <div key={country} className="rounded-2xl bg-slate-50 p-4">
        <h3 className="font-black">{country}</h3>
        {stores.map(([store,url]) => <a key={store} href={url} target="_blank" rel="noopener noreferrer" className="mt-2 block rounded-xl bg-[#07194c] px-4 py-3 font-bold text-white hover:underline">{store} ↗<span className="sr-only"> (opens in a new tab)</span></a>)}
      </div>)}
    </div>
    <a href="#travel-calculator" className="font-bold underline">Compare two flyer prices including fuel costs</a>
  </section>;
}
