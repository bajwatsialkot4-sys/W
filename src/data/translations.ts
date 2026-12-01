import { LanguageCode, LanguageOption } from '../types/marketplace';

export const LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English', nativeLabel: 'English', dir: 'ltr' },
  { code: 'ar', label: 'Arabic', nativeLabel: 'العربية', dir: 'rtl' },
  { code: 'fr', label: 'French', nativeLabel: 'Français', dir: 'ltr' },
];

export interface TranslationDictionary {
  brandTagline: string;
  freeShippingBanner: string;
  searchPlaceholder: string;
  searchBtn: string;
  navHome: string;
  navShop: string;
  navWholesale: string;
  navSellers: string;
  navTrackOrder: string;
  navBlog: string;
  navAbout: string;
  navContact: string;
  navAccount: string;
  navCart: string;
  navAdmin: string;
  navBecomeSeller: string;
  navSellerLogin: string;
  heroEyebrow: string;
  heroCtaShop: string;
  heroCtaCustom: string;
  shopByCategory: string;
  featuredProducts: string;
  trendingProducts: string;
  newArrivals: string;
  bestSellers: string;
  goldSellerSection: string;
  goldSellerSub: string;
  viewAll: string;
  addToCart: string;
  buyNow: string;
  outOfStock: string;
  inStock: string;
  size: string;
  color: string;
  quantity: string;
  sellerLabel: string;
  skuLabel: string;
  materialLabel: string;
  specsLabel: string;
  relatedProducts: string;
  reviewsTitle: string;
  writeReview: string;
  submitReview: string;
  signInToReview: string;
  noReviewsYet: string;
  cartTitle: string;
  emptyCart: string;
  continueShopping: string;
  subtotal: string;
  shipping: string;
  free: string;
  total: string;
  noHiddenFees: string;
  freeShippingProgress: string;
  freeShippingUnlocked: string;
  checkoutTitle: string;
  fullName: string;
  email: string;
  phone: string;
  country: string;
  city: string;
  address: string;
  postalCode: string;
  completeOrder: string;
  orderConfirmedTitle: string;
  orderConfirmedNote: string;
  trackOrderTitle: string;
  trackOrderSub: string;
  orderIdLabel: string;
  trackButton: string;
  manufacturingTitle: string;
  manufacturingSub: string;
  shippingInfoTitle: string;
  customerTrustTitle: string;
  newsletterTitle: string;
  newsletterSub: string;
  newsletterPlaceholder: string;
  subscribeBtn: string;
  subscribedSuccess: string;
  footerRights: string;
  allCategories: string;
  filters: string;
  clearFilters: string;
  priceRange: string;
  sortBy: string;
  sortNewest: string;
  sortPriceAsc: string;
  sortPriceDesc: string;
  sortRating: string;
  noResults: string;
  contactTitle: string;
  sendMessage: string;
  messageSent: string;
}

export const TRANSLATIONS: Record<LanguageCode, TranslationDictionary> = {
  en: {
    brandTagline: 'Sialkot Factory-Direct Apparel & International Sportswear Marketplace',
    freeShippingBanner: 'FREE SHIPPING ON ORDERS OVER $100 · WORLDWIDE EXPORT FROM SIALKOT',
    searchPlaceholder: 'Search hoodies, leather jackets, football kits, tracksuits...',
    searchBtn: 'Search',
    navHome: 'Home',
    navShop: 'Catalog',
    navWholesale: 'Sportswear & Custom',
    navSellers: 'Sellers',
    navTrackOrder: 'Track Order',
    navBlog: 'Journal',
    navAbout: 'About',
    navContact: 'Contact',
    navAccount: 'Account',
    navCart: 'Cart',
    navAdmin: 'Admin',
    navBecomeSeller: 'Sell on W LORD MARKET',
    navSellerLogin: 'Seller Portal',
    heroEyebrow: 'Direct From Sialkot, Pakistan · Serving USA, UK, Europe & Middle East',
    heroCtaShop: 'Explore Catalog',
    heroCtaCustom: 'Custom & Wholesale',
    shopByCategory: 'Shop by Category',
    featuredProducts: 'Featured Collection',
    trendingProducts: 'Trending Now',
    newArrivals: 'New Arrivals',
    bestSellers: 'Best Sellers',
    goldSellerSection: 'Gold Seller Collection',
    goldSellerSub: 'Verified flagship quality from top-tier approved manufacturers',
    viewAll: 'View All',
    addToCart: 'Add to Cart',
    buyNow: 'Buy Now',
    outOfStock: 'Out of Stock',
    inStock: 'In Stock',
    size: 'Size',
    color: 'Color',
    quantity: 'Quantity',
    sellerLabel: 'Verified Seller',
    skuLabel: 'SKU',
    materialLabel: 'Material & Construction',
    specsLabel: 'Specifications',
    relatedProducts: 'Related Products',
    reviewsTitle: 'Customer Reviews',
    writeReview: 'Write a Review',
    submitReview: 'Submit Review',
    signInToReview: 'Sign in with Google to leave a verified review.',
    noReviewsYet: 'No customer reviews yet for this item.',
    cartTitle: 'Shopping Cart',
    emptyCart: 'Your cart is currently empty.',
    continueShopping: 'Browse Catalog',
    subtotal: 'Subtotal',
    shipping: 'International Shipping',
    free: 'FREE',
    total: 'Order Total',
    noHiddenFees: 'No hidden taxes or unexpected checkout fees.',
    freeShippingProgress: 'Add more to unlock free international shipping.',
    freeShippingUnlocked: 'Free shipping unlocked on this order.',
    checkoutTitle: 'Shipping & Order Details',
    fullName: 'Full Name',
    email: 'Email Address',
    phone: 'Phone / WhatsApp',
    country: 'Country',
    city: 'City',
    address: 'Street Address',
    postalCode: 'Postal / ZIP Code',
    completeOrder: 'Complete Order',
    orderConfirmedTitle: 'Order Received & Saved',
    orderConfirmedNote: 'Your order is queued for Admin verification and payment review.',
    trackOrderTitle: 'Track Your Order',
    trackOrderSub: 'Enter your Order ID and checkout email to verify real-time status.',
    orderIdLabel: 'Order ID',
    trackButton: 'Check Order Status',
    manufacturingTitle: 'Sialkot Precision Manufacturing & Wholesale',
    manufacturingSub: 'Partnered with Salman Sports SKT, Salman FKT, and Arslan Sports for export-grade cut-and-sew, leathercraft, and sublimated team kits.',
    shippingInfoTitle: 'International Dispatch & Trade Lanes',
    customerTrustTitle: 'Why Global Buyers Choose W LORD MARKET',
    newsletterTitle: 'Join the Buyer & Wholesale Dispatch',
    newsletterSub: 'Receive seasonal catalog drops, export container schedules, and bulk quotes.',
    newsletterPlaceholder: 'Enter your email address',
    subscribeBtn: 'Subscribe',
    subscribedSuccess: 'Subscribed to W LORD MARKET updates.',
    footerRights: 'All rights reserved.',
    allCategories: 'All Categories',
    filters: 'Filters',
    clearFilters: 'Clear All',
    priceRange: 'Max Price',
    sortBy: 'Sort By',
    sortNewest: 'Newest',
    sortPriceAsc: 'Price: Low to High',
    sortPriceDesc: 'Price: High to Low',
    sortRating: 'Top Rated',
    noResults: 'No matching products found.',
    contactTitle: 'Contact W LORD MARKET',
    sendMessage: 'Send Inquiry',
    messageSent: 'Your message has been received by our export desk.',
  },
  ar: {
    brandTagline: 'سوق سيالكوت المباشر للملابس والملابس الرياضية العالمية',
    freeShippingBanner: 'شحن مجاني للطلبات فوق 100 دولار · تصدير عالمي من سيالكوت',
    searchPlaceholder: 'ابحث عن هوديز، جواكت جلد، أطقم كرة قدم، بدلات رياضية...',
    searchBtn: 'بحث',
    navHome: 'الرئيسية',
    navShop: 'الكتالوج',
    navWholesale: 'ملابس رياضية ومخصصة',
    navSellers: 'البائعون',
    navTrackOrder: 'تتبع الطلب',
    navBlog: 'المدونة',
    navAbout: 'من نحن',
    navContact: 'اتصل بنا',
    navAccount: 'حسابي',
    navCart: 'السلة',
    navAdmin: 'الإدارة',
    navBecomeSeller: 'بع معنا في W LORD MARKET',
    navSellerLogin: 'بوابة البائع',
    heroEyebrow: 'مباشرة من سيالكوت، باكستان · نخدم أمريكا وبريطانيا وأوروبا والشرق الأوسط',
    heroCtaShop: 'تصفح الكتالوج',
    heroCtaCustom: 'طلبات الجملة والتخصيص',
    shopByCategory: 'تسوق حسب الفئة',
    featuredProducts: 'التشكيلة المميزة',
    trendingProducts: 'الأكثر رواجاً الآن',
    newArrivals: 'وصل حديثاً',
    bestSellers: 'الأكثر مبيعاً',
    goldSellerSection: 'مجموعة البائع الذهبي',
    goldSellerSub: 'جودة تصديرية معتمدة من نخبة المصنعين الموثوقين',
    viewAll: 'عرض الكل',
    addToCart: 'أضف إلى السلة',
    buyNow: 'اشترِ الآن',
    outOfStock: 'نفدت الكمية',
    inStock: 'متوفر',
    size: 'المقاس',
    color: 'اللون',
    quantity: 'الكمية',
    sellerLabel: 'بائع معتمد',
    skuLabel: 'رمز المنتج',
    materialLabel: 'الخامة والتصنيع',
    specsLabel: 'المواصفات',
    relatedProducts: 'منتجات ذات صلة',
    reviewsTitle: 'تقييمات العملاء',
    writeReview: 'أضف تقييماً',
    submitReview: 'إرسال التقييم',
    signInToReview: 'سجّل الدخول بحساب Google لإضافة تقييم.',
    noReviewsYet: 'لا توجد تقييمات لهذا المنتج حتى الآن.',
    cartTitle: 'سلة التسوق',
    emptyCart: 'سلة التسوق فارغة حالياً.',
    continueShopping: 'تصفح المنتجات',
    subtotal: 'المجموع الفرعي',
    shipping: 'الشحن الدولي',
    free: 'مجاني',
    total: 'إجمالي الطلب',
    noHiddenFees: 'لا توجد ضرائب خفية أو رسوم إضافية مفاجئة.',
    freeShippingProgress: 'أضف المزيد للحصول على شحن دولي مجاني.',
    freeShippingUnlocked: 'تم تفعيل الشحن المجاني لهذا الطلب.',
    checkoutTitle: 'تفاصيل الشحن والطلب',
    fullName: 'الاسم الكامل',
    email: 'البريد الإلكتروني',
    phone: 'الهاتف / واتساب',
    country: 'الدولة',
    city: 'المدينة',
    address: 'العنوان التفصيلي',
    postalCode: 'الرمز البريدي',
    completeOrder: 'إتمام الطلب',
    orderConfirmedTitle: 'تم استلام وحفظ الطلب',
    orderConfirmedNote: 'طلبك قيد المراجعة الإدارية والتحقق من الدفع.',
    trackOrderTitle: 'تتبع طلبك',
    trackOrderSub: 'أدخل رقم الطلب والبريد الإلكتروني للتحقق من الحالة الفعلية.',
    orderIdLabel: 'رقم الطلب',
    trackButton: 'عرض حالة الطلب',
    manufacturingTitle: 'تصنيع سيالكوت الدقيق وطلبات الجملة',
    manufacturingSub: 'بالشراكة مع Salman Sports SKT و Salman FKT و Arslan Sports لتصنيع الملابس والجلود وأطقم الفرق.',
    shippingInfoTitle: 'الشحن الدولي ومسارات التصدير',
    customerTrustTitle: 'لماذا يختار المشترون العالميون W LORD MARKET',
    newsletterTitle: 'اشترك في نشرة التصدير والعروض',
    newsletterSub: 'احصل على تحديثات الكتالوج ومواعيد الشحن وعروض الجملة.',
    newsletterPlaceholder: 'أدخل بريدك الإلكتروني',
    subscribeBtn: 'اشتراك',
    subscribedSuccess: 'تم الاشتراك في نشرة W LORD MARKET.',
    footerRights: 'جميع الحقوق محفوظة.',
    allCategories: 'جميع الفئات',
    filters: 'تصفية',
    clearFilters: 'مسح الكل',
    priceRange: 'الحد الأقصى للسعر',
    sortBy: 'ترتيب حسب',
    sortNewest: 'الأحدث',
    sortPriceAsc: 'السعر: من الأقل إلى الأعلى',
    sortPriceDesc: 'السعر: من الأعلى إلى الأقل',
    sortRating: 'الأعلى تقييماً',
    noResults: 'لم يتم العثور على منتجات مطابقة.',
    contactTitle: 'تواصل مع W LORD MARKET',
    sendMessage: 'إرسال الرسالة',
    messageSent: 'تم استلام رسالتك من قبل فريق التصدير.',
  },
  fr: {
    brandTagline: 'Place de marché directe d’usine Sialkot · Vêtements & Sportswear',
    freeShippingBanner: 'LIVRAISON GRATUITE DÈS $100 · EXPORT MONDIAL DEPUIS SIALKOT',
    searchPlaceholder: 'Rechercher hoodies, vestes en cuir, maillots, survêtements...',
    searchBtn: 'Rechercher',
    navHome: 'Accueil',
    navShop: 'Catalogue',
    navWholesale: 'Sport & Sur-mesure',
    navSellers: 'Vendeurs',
    navTrackOrder: 'Suivi',
    navBlog: 'Journal',
    navAbout: 'À propos',
    navContact: 'Contact',
    navAccount: 'Compte',
    navCart: 'Panier',
    navAdmin: 'Admin',
    navBecomeSeller: 'Vendre sur W LORD MARKET',
    navSellerLogin: 'Espace Vendeur',
    heroEyebrow: 'Direct de Sialkot, Pakistan · États-Unis, Royaume-Uni, Europe & Moyen-Orient',
    heroCtaShop: 'Explorer le catalogue',
    heroCtaCustom: 'Gros & Sur-mesure',
    shopByCategory: 'Parcourir par catégorie',
    featuredProducts: 'Sélection Vedette',
    trendingProducts: 'Tendances',
    newArrivals: 'Nouveautés',
    bestSellers: 'Meilleures Ventes',
    goldSellerSection: 'Collection Vendeur Or',
    goldSellerSub: 'Qualité export vérifiée auprès de fabricants certifiés',
    viewAll: 'Tout voir',
    addToCart: 'Ajouter au panier',
    buyNow: 'Acheter maintenant',
    outOfStock: 'Rupture de stock',
    inStock: 'En stock',
    size: 'Taille',
    color: 'Couleur',
    quantity: 'Quantité',
    sellerLabel: 'Vendeur vérifié',
    skuLabel: 'Référence SKU',
    materialLabel: 'Matière & Fabrication',
    specsLabel: 'Caractéristiques',
    relatedProducts: 'Produits similaires',
    reviewsTitle: 'Avis clients',
    writeReview: 'Laisser un avis',
    submitReview: 'Publier l’avis',
    signInToReview: 'Connectez-vous avec Google pour publier un avis.',
    noReviewsYet: 'Aucun avis pour ce produit pour le moment.',
    cartTitle: 'Panier',
    emptyCart: 'Votre panier est actuellement vide.',
    continueShopping: 'Voir le catalogue',
    subtotal: 'Sous-total',
    shipping: 'Livraison internationale',
    free: 'GRATUIT',
    total: 'Total commande',
    noHiddenFees: 'Aucune taxe cachée ni frais imprévus.',
    freeShippingProgress: 'Ajoutez des articles pour débloquer la livraison gratuite.',
    freeShippingUnlocked: 'Livraison internationale gratuite débloquée.',
    checkoutTitle: 'Livraison & Détails de commande',
    fullName: 'Nom complet',
    email: 'Adresse e-mail',
    phone: 'Téléphone / WhatsApp',
    country: 'Pays',
    city: 'Ville',
    address: 'Adresse postale',
    postalCode: 'Code postal',
    completeOrder: 'Finaliser la commande',
    orderConfirmedTitle: 'Commande reçue et enregistrée',
    orderConfirmedNote: 'Votre commande est en attente de validation Admin et de paiement.',
    trackOrderTitle: 'Suivre votre commande',
    trackOrderSub: 'Entrez votre numéro de commande et e-mail pour vérifier le statut.',
    orderIdLabel: 'Numéro de commande',
    trackButton: 'Vérifier le statut',
    manufacturingTitle: 'Fabrication Sialkot & Vente en gros',
    manufacturingSub: 'En partenariat avec Salman Sports SKT, Salman FKT et Arslan Sports pour les vestes en cuir, streetwear et équipements de clubs.',
    shippingInfoTitle: 'Expédition internationale & Logistique',
    customerTrustTitle: 'Pourquoi choisir W LORD MARKET',
    newsletterTitle: 'Bulletin d’exportation & Nouveautés',
    newsletterSub: 'Recevez nos lancements saisonniers et tarifs de gros.',
    newsletterPlaceholder: 'Votre adresse e-mail',
    subscribeBtn: 'S’abonner',
    subscribedSuccess: 'Inscription confirmée aux actualités W LORD MARKET.',
    footerRights: 'Tous droits réservés.',
    allCategories: 'Toutes les catégories',
    filters: 'Filtres',
    clearFilters: 'Réinitialiser',
    priceRange: 'Prix maximum',
    sortBy: 'Trier par',
    sortNewest: 'Nouveautés',
    sortPriceAsc: 'Prix croissant',
    sortPriceDesc: 'Prix décroissant',
    sortRating: 'Mieux notés',
    noResults: 'Aucun produit correspondant trouvé.',
    contactTitle: 'Contacter W LORD MARKET',
    sendMessage: 'Envoyer le message',
    messageSent: 'Votre message a bien été transmis à notre bureau export.',
  },
};
