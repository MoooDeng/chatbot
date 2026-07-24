const policies = {
  delivery: {
    topic: 'delivery',
    summaryTh: 'กรุงเทพฯ จัดส่ง 1-2 วันทำการ ต่างจังหวัด 2-5 วันทำการค่ะ',
    summaryEn: 'Bangkok delivery takes 1-2 business days. Other provinces take 2-5 business days.'
  },
  payment: {
    topic: 'payment',
    summaryTh: 'รองรับการโอนเงิน บัตรเครดิต และ QR payment ค่ะ',
    summaryEn: 'Payment options are bank transfer, credit card, and QR payment.'
  },
  warranty: {
    topic: 'warranty',
    summaryTh: 'รับประกัน 1 ปีสำหรับความเสียหายจากการผลิต ไม่รวมการใช้งานผิดวิธีหรืออุบัติเหตุค่ะ',
    summaryEn: 'Warranty covers manufacturing defects for 1 year. Misuse and accidents are not covered.'
  },
  return_policy: {
    topic: 'return_policy',
    summaryTh: 'คืนสินค้าได้ภายใน 7 วันเมื่อยังไม่ผ่านการใช้งานและอยู่ในบรรจุภัณฑ์เดิม สินค้า customized หรือ engraved ไม่สามารถคืนได้ค่ะ',
    summaryEn: 'Returns are accepted within 7 days if unused and in original packaging. Customized or engraved items are not returnable.'
  }
};

export function runPolicyTool(args = {}) {
  const topic = normalizeTopic(args.topic);

  return {
    toolName: 'getPolicy',
    policy: policies[topic]
  };
}

function normalizeTopic(topic) {
  if (typeof topic !== 'string') return null;

  const value = topic.trim().toLowerCase();
  if (['shipping', 'delivery'].includes(value)) return 'delivery';
  if (['pay', 'payment'].includes(value)) return 'payment';
  if (['warranty', 'repair'].includes(value)) return 'warranty';
  if (['return', 'return_policy', 'exchange'].includes(value)) return 'return_policy';

  return null;
}
