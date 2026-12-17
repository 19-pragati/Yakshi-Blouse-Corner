// UI text in English and Hindi. Product and page content comes from the database (name / name_hi).
// Hindi strings should be reviewed by a native speaker before launch (noted in docs/PROGRESS.md).
export const dictionary = {
  en: {
    skip: 'Skip to main content',
    shop: 'Shop', collections: 'Collections', bridal: 'Bridal', festive: 'Festive', custom: 'Custom Stitching', visit: 'Visit Boutique',
    search: 'Search', searchPlaceholder: 'Search blouses — try “red silk bridal under 3000”', voiceSearch: 'Search by voice',
    wishlist: 'Wishlist', bag: 'Bag', account: 'Account', signIn: 'Sign in', signOut: 'Sign out', menu: 'Menu', close: 'Close',
    newArrivals: 'New Arrivals', bestsellers: 'Bestsellers', viewAll: 'View all', shopNow: 'Shop now',
    addToBag: 'Add to bag', buyNow: 'Buy now', added: 'Added to your bag', outOfStock: 'Out of stock', onlyLeft: 'Only {n} left',
    madeToOrder: 'Made to order', selectSize: 'Select a size', size: 'Size', colour: 'Colour', quantity: 'Quantity',
    yourBag: 'Your bag', emptyBag: 'Your bag is empty', continueShopping: 'Continue shopping', checkout: 'Checkout', subtotal: 'Subtotal',
    shipping: 'Shipping', total: 'Total', remove: 'Remove', saveForLater: 'Save for later',
    filters: 'Filters', sort: 'Sort', clearAll: 'Clear all', results: '{n} designs', noResults: 'No blouses match these choices',
    deliveryAcrossIndia: 'Home delivery across India', codAvailable: 'Cash on Delivery', easyExchange: 'Easy exchanges', handcrafted: 'Handpicked designs',
    accessibility: 'Accessibility', textSize: 'Text size', highContrast: 'High contrast', reduceMotion: 'Reduce motion', language: 'Language',
    trackOrder: 'Track order', contact: 'Contact', about: 'Our story', faqs: 'FAQs', policies: 'Policies',
    newsletter: 'Join our letter', newsletterHint: 'New collections and festive edits, once or twice a month. No spam.', subscribe: 'Subscribe',
    loading: 'Loading…', retry: 'Try again',
  },
  hi: {
    skip: 'मुख्य सामग्री पर जाएँ',
    shop: 'खरीदें', collections: 'कलेक्शन', bridal: 'ब्राइडल', festive: 'त्योहार', custom: 'कस्टम सिलाई', visit: 'बुटीक आएँ',
    search: 'खोजें', searchPlaceholder: 'ब्लाउज़ खोजें — जैसे “लाल सिल्क ब्राइडल 3000 से कम”', voiceSearch: 'बोलकर खोजें',
    wishlist: 'विशलिस्ट', bag: 'बैग', account: 'खाता', signIn: 'साइन इन', signOut: 'साइन आउट', menu: 'मेन्यू', close: 'बंद करें',
    newArrivals: 'नए डिज़ाइन', bestsellers: 'सबसे ज़्यादा बिकने वाले', viewAll: 'सभी देखें', shopNow: 'अभी खरीदें',
    addToBag: 'बैग में डालें', buyNow: 'अभी खरीदें', added: 'आपके बैग में जोड़ दिया गया', outOfStock: 'स्टॉक में नहीं', onlyLeft: 'सिर्फ़ {n} बचे हैं',
    madeToOrder: 'ऑर्डर पर बनाया जाता है', selectSize: 'साइज़ चुनें', size: 'साइज़', colour: 'रंग', quantity: 'मात्रा',
    yourBag: 'आपका बैग', emptyBag: 'आपका बैग खाली है', continueShopping: 'खरीदारी जारी रखें', checkout: 'चेकआउट', subtotal: 'उप-योग',
    shipping: 'डिलीवरी शुल्क', total: 'कुल', remove: 'हटाएँ', saveForLater: 'बाद के लिए रखें',
    filters: 'फ़िल्टर', sort: 'क्रम', clearAll: 'सब हटाएँ', results: '{n} डिज़ाइन', noResults: 'इन विकल्पों से कोई ब्लाउज़ नहीं मिला',
    deliveryAcrossIndia: 'पूरे भारत में होम डिलीवरी', codAvailable: 'कैश ऑन डिलीवरी', easyExchange: 'आसान एक्सचेंज', handcrafted: 'चुनिंदा डिज़ाइन',
    accessibility: 'सुलभता', textSize: 'अक्षर का आकार', highContrast: 'हाई कॉन्ट्रास्ट', reduceMotion: 'कम एनिमेशन', language: 'भाषा',
    trackOrder: 'ऑर्डर ट्रैक करें', contact: 'संपर्क', about: 'हमारी कहानी', faqs: 'सवाल-जवाब', policies: 'नीतियाँ',
    newsletter: 'हमारी चिट्ठी पाएँ', newsletterHint: 'नए कलेक्शन और त्योहार की खास पेशकश, महीने में एक-दो बार।', subscribe: 'सदस्यता लें',
    loading: 'लोड हो रहा है…', retry: 'फिर से कोशिश करें',
  },
} as const

export type Lang = keyof typeof dictionary
export type DictKey = keyof (typeof dictionary)['en']
