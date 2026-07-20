import crypto from 'node:crypto';
import { getActiveProducts } from '../models/productModel.js';
import { logInfo, maskText } from '../utils/logger.js';

const MOCK_RESPONSE_DELAY_MS = 1200;
const sessions = new Map();

export async function chatWithMockAssistant({ message, threadId }) {
  const startedAt = Date.now();
  const activeThreadId = threadId ?? `mock_${crypto.randomUUID()}`;
  const session = getSession(activeThreadId);
  const products = await getProducts();
  const normalizedMessage = normalize(message);
  const language = detectLanguage(message);
  const analysis = analyzeMessage(normalizedMessage, products);

  logInfo('mock.service', 'building mock assistant response', {
    threadId: activeThreadId,
    language,
    productCount: products.length,
    selectedProductCode: session.selectedProductCode,
    messagePreview: maskText(message)
  });

  updateSession(session, analysis);

  const answer = buildAnswer({
    language,
    normalizedMessage,
    analysis,
    session,
    products
  });

  session.turns.push({ role: 'user', content: message, language });
  session.turns.push({ role: 'assistant', content: answer, language });

  await delay(MOCK_RESPONSE_DELAY_MS + Math.min(answer.length * 4, 900));
  logInfo('mock.service', 'mock response ready', {
    threadId: activeThreadId,
    answerPreview: maskText(answer),
    durationMs: Date.now() - startedAt
  });

  return {
    threadId: activeThreadId,
    answer
  };
}

async function getProducts() {
  const products = await getActiveProducts();

  return products.map((product) => ({
    ...product,
    pitchTh: buildPitch(product, 'th'),
    pitchEn: buildPitch(product, 'en')
  }));
}

function getSession(threadId) {
  if (!sessions.has(threadId)) {
    sessions.set(threadId, {
      selectedProductCode: null,
      budget: null,
      occasion: null,
      recipient: null,
      style: null,
      turns: []
    });
  }

  return sessions.get(threadId);
}

function analyzeMessage(value, products) {
  const budget = extractBudget(value);
  const product = findProduct(value, products);

  return {
    budget,
    product,
    wantsCatalog: includesAny(value, ['มีสินค้า', 'สินค้าอะไร', 'ขายอะไร', 'catalog', 'products', 'all items', 'show me', 'รุ่นไหน']),
    wantsRecommendation: includesAny(value, ['แนะนำ', 'เลือก', 'ของขวัญ', 'เหมาะ', 'ไหนดี', 'recommend', 'suggest', 'gift']),
    wantsPrice: includesAny(value, ['ราคา', 'เท่าไหร่', 'กี่บาท', 'งบ', 'budget', 'price', 'how much']),
    wantsClose: includesAny(value, ['ซื้อ', 'สั่ง', 'เอา', 'รับ', 'checkout', 'ปิดการขาย', 'ตกลง', 'สนใจตัวนี้', 'buy', 'order', 'take this']),
    asksDelivery: includesAny(value, ['ส่ง', 'จัดส่ง', 'delivery', 'shipping', 'ต่างจังหวัด', 'กี่วัน']),
    asksWarranty: includesAny(value, ['ประกัน', 'warranty', 'repair', 'ซ่อม']),
    asksReturn: includesAny(value, ['คืน', 'เปลี่ยน', 'return', 'exchange']),
    asksPayment: includesAny(value, ['จ่าย', 'ชำระ', 'โอน', 'บัตร', 'qr', 'payment', 'credit card']),
    occasion: detectOccasion(value),
    recipient: detectRecipient(value),
    style: detectStyle(value)
  };
}

function updateSession(session, analysis) {
  if (analysis.budget) session.budget = analysis.budget;
  if (analysis.product) session.selectedProductCode = analysis.product.code;
  if (analysis.occasion) session.occasion = analysis.occasion;
  if (analysis.recipient) session.recipient = analysis.recipient;
  if (analysis.style) session.style = analysis.style;
}

function buildAnswer({ language, normalizedMessage, analysis, session, products }) {
  if (language === 'en') {
    return buildEnglishAnswer({ normalizedMessage, analysis, session, products });
  }

  return buildThaiAnswer({ normalizedMessage, analysis, session, products });
}

function buildThaiAnswer({ normalizedMessage, analysis, session, products }) {
  if (isGreeting(normalizedMessage)) {
    return [
      'สวัสดีค่ะ Tiffany Concierge ยินดีช่วยดูสินค้าและแนะนำของขวัญให้นะคะ',
      'วันนี้กำลังมองหาให้ใคร หรือมีงบประมาณประมาณเท่าไหร่คะ'
    ].join('\n');
  }

  if (analysis.wantsCatalog) return buildCatalogAnswer(products, 'th');
  if (analysis.asksDelivery) return 'ข้อมูล mock: กรุงเทพฯ จัดส่ง 1-2 วันทำการ ต่างจังหวัด 2-5 วันทำการค่ะ ถ้าต้องการสั่งซื้อ ฉันช่วยสรุปรายการต่อได้เลยค่ะ';
  if (analysis.asksWarranty) return 'ข้อมูล mock: รับประกัน 1 ปีสำหรับความเสียหายจากการผลิต ไม่รวมการใช้งานผิดวิธี อุบัติเหตุ หรือซ่อมจากภายนอกค่ะ';
  if (analysis.asksReturn) return 'ข้อมูล mock: คืนสินค้าได้ภายใน 7 วันเมื่อสินค้ายังไม่ผ่านการใช้งานและอยู่ในบรรจุภัณฑ์เดิม สินค้าสลักชื่อหรือ customized ไม่สามารถคืนได้ค่ะ';
  if (analysis.asksPayment) return 'ข้อมูล mock: รองรับโอนเงิน บัตรเครดิต และ QR payment ค่ะ หลังยืนยันสินค้าแล้วระบบจะออกออเดอร์และแจ้งขั้นตอนชำระเงินต่อค่ะ';

  if (analysis.wantsClose) {
    const product = analysis.product ?? getSelectedProduct(session, products) ?? recommendProducts(session, products)[0];
    return buildClosingAnswer(product, 'th');
  }

  if (analysis.wantsPrice && !analysis.wantsRecommendation && (analysis.product || session.selectedProductCode)) {
    const product = analysis.product ?? getSelectedProduct(session, products);
    return buildProductAnswer(product, 'th', true);
  }

  if (analysis.wantsRecommendation || analysis.budget || analysis.occasion || analysis.recipient || analysis.style) {
    return buildRecommendationAnswer(session, products, 'th');
  }

  if (analysis.product && !analysis.wantsRecommendation) return buildProductAnswer(analysis.product, 'th', false);

  return buildHelpfulFallback(session, products, 'th');
}

function buildEnglishAnswer({ normalizedMessage, analysis, session, products }) {
  if (isGreeting(normalizedMessage)) {
    return [
      'Hi, welcome to Tiffany Concierge. I can help you browse products, compare options, and prepare a mock order.',
      'Who are you shopping for, and do you have a budget in mind?'
    ].join('\n');
  }

  if (analysis.wantsCatalog) return buildCatalogAnswer(products, 'en');
  if (analysis.asksDelivery) return 'Mock delivery info: Bangkok delivery takes 1-2 business days. Other provinces take 2-5 business days.';
  if (analysis.asksWarranty) return 'Mock warranty info: 1 year for manufacturing defects. Misuse, accidents, and unauthorized repairs are not covered.';
  if (analysis.asksReturn) return 'Mock return policy: returns are accepted within 7 days if the item is unused and in original packaging. Customized or engraved items are not returnable.';
  if (analysis.asksPayment) return 'Mock payment options: bank transfer, credit card, and QR payment. After product confirmation, the system can prepare the order details.';

  if (analysis.wantsClose) {
    const product = analysis.product ?? getSelectedProduct(session, products) ?? recommendProducts(session, products)[0];
    return buildClosingAnswer(product, 'en');
  }

  if (analysis.wantsPrice && !analysis.wantsRecommendation && (analysis.product || session.selectedProductCode)) {
    const product = analysis.product ?? getSelectedProduct(session, products);
    return buildProductAnswer(product, 'en', true);
  }

  if (analysis.wantsRecommendation || analysis.budget || analysis.occasion || analysis.recipient || analysis.style) {
    return buildRecommendationAnswer(session, products, 'en');
  }

  if (analysis.product && !analysis.wantsRecommendation) return buildProductAnswer(analysis.product, 'en', false);

  return buildHelpfulFallback(session, products, 'en');
}

function buildCatalogAnswer(products, language) {
  if (products.length === 0) {
    return language === 'en'
      ? 'No active products were found in the AdaTiffany database yet.'
      : 'ตอนนี้ยังไม่พบข้อมูลสินค้า active ในฐานข้อมูล AdaTiffany ค่ะ';
  }

  if (language === 'en') {
    return [
      `I found ${products.length} active products from AdaTiffany:`,
      ...products.map(
        (product, index) =>
          `${index + 1}. ${product.name} (${product.code}) - ${product.material || 'material not specified'}, ${formatPrice(product.price)} THB`
      ),
      'Tell me the occasion, recipient, style, or budget, and I can narrow this down.'
    ].join('\n');
  }

  return [
    `ตอนนี้ดึงข้อมูลจาก AdaTiffany ได้ ${products.length} รายการค่ะ`,
    ...products.map(
      (product, index) =>
        `${index + 1}. ${product.name} (${product.code}) - ${product.material || 'ไม่ระบุวัสดุ'}, ราคา ${formatPrice(product.price)} บาท`
    ),
    'ถ้าบอกโอกาส เช่น ให้แฟน รับปริญญา วันครบรอบ หรือบอกงบประมาณ ฉันช่วยคัดตัวที่เหมาะที่สุดให้ได้ค่ะ'
  ].join('\n');
}

function buildRecommendationAnswer(session, products, language) {
  const recommended = recommendProducts(session, products);
  const inBudget = session.budget ? recommended.filter((product) => product.price <= session.budget) : recommended;
  const overBudget = session.budget ? recommended.filter((product) => product.price > session.budget) : [];
  const context = describeContext(session, language);
  const primary = inBudget.length > 0 ? inBudget : recommended;
  const optional = inBudget.length > 0 ? overBudget : [];

  if (language === 'en') {
    const lines = [
      context ? `Based on ${context}, I recommend:` : 'Here are the best starting options:',
      ...primary.map(
        (product, index) =>
          `${index + 1}. ${product.name} (${product.code}) - ${formatPrice(product.price)} THB. ${product.pitchEn}`
      )
    ];

    if (optional.length > 0) {
      lines.push(
        'Slightly above budget but still relevant:',
        ...optional.map((product) => `- ${product.name} (${product.code}) - ${formatPrice(product.price)} THB`)
      );
    }

    lines.push(buildNextQuestion(session, language));
    return lines.join('\n');
  }

  const lines = [
    context ? `จากข้อมูลที่ให้มา (${context}) ฉันแนะนำตามนี้ค่ะ` : 'ฉันแนะนำตัวเลือกที่เหมาะกับการเริ่มต้นดูสินค้าแบบนี้ค่ะ',
    ...primary.map(
      (product, index) =>
        `${index + 1}. ${product.name} (${product.code}) ราคา ${formatPrice(product.price)} บาท - ${product.pitchTh}`
    )
  ];

  if (optional.length > 0) {
    lines.push(
      'ตัวเลือกที่เกินงบเล็กน้อยแต่เหมาะกับโอกาสนี้:',
      ...optional.map((product) => `- ${product.name} (${product.code}) ราคา ${formatPrice(product.price)} บาท`)
    );
  }

  lines.push(buildNextQuestion(session, language));
  return lines.join('\n');
}

function buildProductAnswer(product, language, includePriceLead) {
  if (language === 'en') {
    const lead = includePriceLead
      ? `${product.name} (${product.code}) is ${formatPrice(product.price)} THB.`
      : `${product.name} (${product.code}) details from AdaTiffany:`;

    return [
      lead,
      product.pitchEn,
      `Material: ${product.material || 'not specified'}`,
      'I can also compare it with other items or prepare a mock order.'
    ].join('\n');
  }

  const lead = includePriceLead
    ? `${product.name} (${product.code}) ราคา mock ${formatPrice(product.price)} บาทค่ะ`
    : `${product.name} (${product.code}) รายละเอียดจากฐานข้อมูล AdaTiffany ค่ะ`;

  return [
    lead,
    product.pitchTh,
    `วัสดุ: ${product.material || 'ไม่ระบุ'}`,
    'ถ้าต้องการเปรียบเทียบกับรุ่นอื่น หรือให้ช่วยปิดออเดอร์ แจ้งได้เลยค่ะ'
  ].join('\n');
}

function buildClosingAnswer(product, language) {
  if (language === 'en') {
    return [
      `Certainly. Mock order summary: ${product.name}`,
      `Product code: ${product.code}. Price: ${formatPrice(product.price)} THB`,
      'Please provide customer name, phone number, and delivery address so the system can prepare the order.'
    ].join('\n');
  }

  return [
    `ได้ค่ะ สรุปรายการ mock คือ ${product.name}`,
    `รหัสสินค้า ${product.code} ราคา ${formatPrice(product.price)} บาท`,
    'รบกวนแจ้งชื่อ เบอร์โทร และที่อยู่จัดส่ง เพื่อให้ระบบออกออเดอร์ต่อได้ค่ะ'
  ].join('\n');
}

function buildHelpfulFallback(session, products, language) {
  const selectedProduct = getSelectedProduct(session, products);

  if (language === 'en') {
    if (selectedProduct) {
      return [
        `We are currently discussing ${selectedProduct.name}.`,
        'You can ask about price, delivery, warranty, or type "order this" to prepare a mock order.'
      ].join('\n');
    }

    return [
      'I can help answer product questions, recommend gifts, and prepare a mock sales close.',
      'Could you tell me who this is for, the occasion, and your approximate budget?'
    ].join('\n');
  }

  if (selectedProduct) {
    return [
      `ตอนนี้เราคุยกันเรื่อง ${selectedProduct.name} อยู่ค่ะ`,
      'คุณสามารถถามต่อเรื่องราคา การจัดส่ง การรับประกัน หรือพิมพ์ "สั่งตัวนี้" เพื่อให้ฉันสรุปรายการได้เลยค่ะ'
    ].join('\n');
  }

  return [
    'ได้ค่ะ ฉันช่วยได้ทั้งตอบคำถามสินค้า แนะนำของขวัญ และพาไปปิดการขาย',
    'ลองบอกฉันเพิ่มนิดหนึ่งได้ไหมคะว่า ซื้อให้ใคร โอกาสอะไร และมีงบประมาณประมาณเท่าไหร่'
  ].join('\n');
}

function recommendProducts(session, products) {
  return products
    .map((product) => ({ product, score: scoreProduct(product, session) }))
    .sort((a, b) => b.score - a.score || a.product.price - b.product.price)
    .map((item) => item.product);
}

function scoreProduct(product, session) {
  let score = 0;

  if (session.budget) {
    score += product.price <= session.budget ? 4 : -3;
    score += Math.max(0, 3 - Math.abs(product.price - session.budget) / 10000);
  }

  if (session.occasion && product.tags.includes(session.occasion)) score += 3;
  if (session.recipient && product.tags.includes(session.recipient)) score += 3;
  if (session.style && product.tags.includes(session.style)) score += 2;
  if (!session.budget && product.tags.includes('accessible')) score += 1;

  return score;
}

function buildPitch(product, language) {
  if (language === 'en') {
    if (product.type === 'ring') return `${product.name} in ${product.material}, suitable for anniversaries, romantic gifts, or daily luxury wear.`;
    if (product.type === 'necklace') return `${product.name} in ${product.material}, romantic, easy to wear, and a safe gift choice.`;
    if (product.type === 'bracelet') return `${product.name} in ${product.material}, with a clear Tiffany signature look.`;
    return `${product.name} in ${product.material || 'unspecified material'}, suitable as a Tiffany-style gift.`;
  }

  if (product.type === 'ring') return `${product.localName || product.name} วัสดุ ${product.material} เหมาะกับวันครบรอบ ของขวัญโรแมนติก หรือใส่ทุกวัน`;
  if (product.type === 'necklace') return `${product.localName || product.name} วัสดุ ${product.material} โทนโรแมนติก ใส่ง่าย และเป็นของขวัญที่ปลอดภัย`;
  if (product.type === 'bracelet') return `${product.localName || product.name} วัสดุ ${product.material} ให้ลุค Tiffany signature เหมาะกับของขวัญที่ดูสดใส`;
  return `${product.localName || product.name} วัสดุ ${product.material || 'ไม่ระบุ'} เหมาะสำหรับเป็นของขวัญสไตล์ Tiffany`;
}

function findProduct(value, products) {
  return products.find((product) => {
    const productWords = normalize(`${product.code} ${product.name} ${product.localName} ${product.model}`);

    return product.keywords.some((keyword) => value.includes(keyword)) ||
      productWords.split(/\s+/).some((part) => part.length > 3 && value.includes(part));
  });
}

function extractBudget(value) {
  const match = value.replace(/,/g, '').match(/(\d{4,6})/);
  return match ? Number(match[1]) : null;
}

function detectOccasion(value) {
  if (includesAny(value, ['ครบรอบ', 'anniversary', 'แต่งงาน', 'หมั้น'])) return 'anniversary';
  if (includesAny(value, ['วาเลนไทน์', 'valentine', 'แฟน', 'girlfriend'])) return 'romantic';
  if (includesAny(value, ['รับปริญญา', 'graduation'])) return 'graduation';
  return null;
}

function detectRecipient(value) {
  if (includesAny(value, ['แฟน', 'girlfriend', 'partner', 'คนรัก'])) return 'girlfriend';
  if (includesAny(value, ['เพื่อน', 'friend'])) return 'friend';
  return null;
}

function detectStyle(value) {
  if (includesAny(value, ['เรียบ', 'มินิมอล', 'minimal', 'ใส่ง่าย', 'daily'])) return 'daily';
  if (includesAny(value, ['tiffany blue', 'สีฟ้า', 'signature', 'สดใส'])) return 'signature';
  if (includesAny(value, ['หรู', 'แพง', 'พรีเมียม', 'premium', 'luxury'])) return 'premium';
  return null;
}

function describeContext(session, language) {
  const parts = [];

  if (session.recipient) parts.push(`${language === 'en' ? 'recipient' : 'ผู้รับ'}: ${translateTag(session.recipient, language)}`);
  if (session.occasion) parts.push(`${language === 'en' ? 'occasion' : 'โอกาส'}: ${translateTag(session.occasion, language)}`);
  if (session.style) parts.push(`${language === 'en' ? 'style' : 'สไตล์'}: ${translateTag(session.style, language)}`);
  if (session.budget) parts.push(`${language === 'en' ? 'budget' : 'งบประมาณ'}: ${formatPrice(session.budget)} ${language === 'en' ? 'THB' : 'บาท'}`);

  return parts.join(', ');
}

function buildNextQuestion(session, language) {
  if (language === 'en') {
    if (!session.budget) return 'What budget range do you have in mind?';
    if (!session.recipient) return 'Is this for yourself or as a gift for someone?';
    return 'If you like one, type the product name or "order this".';
  }

  if (!session.budget) return 'มีงบประมาณในใจประมาณเท่าไหร่คะ ฉันจะช่วยคัดให้แม่นขึ้นค่ะ';
  if (!session.recipient) return 'ซื้อให้ตัวเองหรือเป็นของขวัญให้ใครคะ';
  return 'ถ้าถูกใจตัวไหน พิมพ์ชื่อสินค้า หรือพิมพ์ "สั่งตัวนี้" ได้เลยค่ะ';
}

function getSelectedProduct(session, products) {
  return products.find((product) => product.code === session.selectedProductCode) ?? null;
}

function translateTag(tag, language) {
  const dictionaries = {
    en: {
      anniversary: 'anniversary',
      romantic: 'romantic',
      graduation: 'graduation',
      girlfriend: 'partner',
      friend: 'friend',
      daily: 'minimal/daily wear',
      signature: 'Tiffany signature',
      premium: 'premium'
    },
    th: {
      anniversary: 'วันครบรอบ',
      romantic: 'โรแมนติก',
      graduation: 'รับปริญญา',
      girlfriend: 'แฟน',
      friend: 'เพื่อน',
      daily: 'ใส่ง่าย/มินิมอล',
      signature: 'Tiffany signature',
      premium: 'พรีเมียม'
    }
  };

  return dictionaries[language]?.[tag] ?? tag;
}

function detectLanguage(message) {
  const hasThai = /[\u0E00-\u0E7F]/.test(message);
  const hasEnglish = /[A-Za-z]/.test(message);

  if (hasEnglish && !hasThai) return 'en';
  return 'th';
}

function isGreeting(value) {
  return ['สวัสดี', 'hello', 'hi', 'ดีครับ', 'ดีค่ะ'].some((word) => value.includes(word));
}

function includesAny(value, keywords) {
  return keywords.some((keyword) => value.includes(keyword.toLowerCase()));
}

function normalize(value) {
  return value.toLowerCase().trim();
}

function formatPrice(value) {
  return new Intl.NumberFormat('th-TH').format(value);
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
