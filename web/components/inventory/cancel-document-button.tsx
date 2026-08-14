'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';

export function CancelDocumentButton({
  documentId,
  documentNo,
}: {
  documentId: number;
  documentNo: string;
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  async function cancelDocument() {
    const confirmed = window.confirm(`确认取消库存单据《${documentNo}》吗？系统会生成反向库存流水。`);
    if (!confirmed) return;

    setSubmitting(true);
    try {
      const response = await fetch(`/api/inventory/documents/${documentId}/cancel`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ remark: `Web 端取消《${documentNo}》` }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || '取消库存单据失败');
      router.refresh();
    } catch (error) {
      window.alert(error instanceof Error ? error.message : '取消库存单据失败');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={submitting}
      onClick={cancelDocument}
    >
      {submitting ? '处理中' : '取消单据'}
    </Button>
  );
}
