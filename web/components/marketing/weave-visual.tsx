import { Boxes, FileText, History, Smartphone, UsersRound } from 'lucide-react';
import styles from './weave-visual.module.css';

const nodes = [
  { label: '商品', icon: Boxes, className: styles.nodeProduct },
  { label: '单据', icon: FileText, className: styles.nodeDocument },
  { label: '成员', icon: UsersRound, className: styles.nodeMember },
  { label: '现场', icon: Smartphone, className: styles.nodeMobile },
  { label: '记录', icon: History, className: styles.nodeHistory },
];

export function WeaveVisual() {
  return (
    <div className={styles.scene} aria-label="商品、单据、库存与成员汇入同一个企业空间的示意图">
      <div className={styles.aurora} />
      {nodes.map((node) => (
        <div key={node.label} className={`${styles.node} ${node.className}`}>
          <node.icon />
          <span>{node.label}</span>
        </div>
      ))}
      <div className={styles.core}>
        <span className={styles.coreEyebrow}>ZHIXU WORKSPACE</span>
        <strong>企业空间</strong>
        <span>同一套业务数据</span>
      </div>
      <div className={styles.status}><i /> Web 与小程序实时同步</div>
    </div>
  );
}
