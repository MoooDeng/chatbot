export function getOutOfScopeReply(message) {
  const normalizedMessage = message.trim();

  if (normalizedMessage.length > 0) {
    return null;
  }

  return isEnglish(normalizedMessage)
    ? 'Please type a Tiffany product, service, or order question.'
    : 'กรุณาพิมพ์คำถามเกี่ยวกับสินค้า Tiffany บริการ หรือการสั่งซื้อค่ะ';
}

function isEnglish(value) {
  return /[a-z]/i.test(value) && !/[\u0E00-\u0E7F]/.test(value);
}
