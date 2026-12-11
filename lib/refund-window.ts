export function canRequestRefund(order: {
  status: string;
  refundStatus: string;
  returnDeadline?: string | null;
}) {
  return (
    ['confirmed', 'processing', 'shipped', 'delivered'].includes(order.status) &&
    ['none', 'rejected'].includes(order.refundStatus) &&
    (!order.returnDeadline || Date.now() <= Date.parse(order.returnDeadline))
  );
}
