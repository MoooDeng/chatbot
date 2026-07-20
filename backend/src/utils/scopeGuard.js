const allowedKeywords = [
  'tiffany',
  'product',
  'products',
  'catalog',
  'price',
  'recommend',
  'gift',
  'ring',
  'necklace',
  'pendant',
  'bracelet',
  'delivery',
  'shipping',
  'warranty',
  'return',
  'payment',
  'order',
  'checkout',
  'buy',
  'สินค้า',
  'ราคา',
  'แนะนำ',
  'ของขวัญ',
  'แหวน',
  'สร้อย',
  'กำไล',
  'จี้',
  'หัวใจ',
  'จัดส่ง',
  'ส่ง',
  'ประกัน',
  'คืน',
  'เปลี่ยน',
  'ชำระ',
  'จ่าย',
  'สั่ง',
  'ซื้อ',
  'ปิดการขาย',
  'งบ',
  'โปรโมชัน',
  'โปรโมชั่น'
];

const greetingKeywords = ['hi', 'hello', 'สวัสดี', 'ดีครับ', 'ดีค่ะ'];

export function getOutOfScopeReply(message) {
  const normalizedMessage = message.toLowerCase().trim();

  if (isAllowedMessage(normalizedMessage)) {
    return null;
  }

  return isEnglish(normalizedMessage)
    ? 'I can help only with Tiffany product information, recommendations, service details, and order support. Please ask me about Tiffany products, pricing, delivery, warranty, payment, or ordering.'
    : 'ขออภัยค่ะ ฉันช่วยตอบได้เฉพาะข้อมูลสินค้า Tiffany การแนะนำสินค้า รายละเอียดบริการ และการสั่งซื้อเท่านั้นค่ะ กรุณาถามเกี่ยวกับสินค้า ราคา การจัดส่ง การรับประกัน การชำระเงิน หรือการสั่งซื้อ Tiffany นะคะ';
}

function isAllowedMessage(normalizedMessage) {
  if (!normalizedMessage) {
    return false;
  }

  if (greetingKeywords.some((keyword) => normalizedMessage.includes(keyword))) {
    return true;
  }

  if (allowedKeywords.some((keyword) => normalizedMessage.includes(keyword))) {
    return true;
  }

  if (/tfy-[a-z]+-\d+/i.test(normalizedMessage)) {
    return true;
  }

  return false;
}

function isEnglish(value) {
  return /[a-z]/i.test(value) && !/[\u0E00-\u0E7F]/.test(value);
}
