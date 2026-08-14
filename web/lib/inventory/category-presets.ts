export type CategoryPresetId = 'apparel' | 'food' | 'retail';

export type CategorySeed = {
  code: string;
  name: string;
  children?: CategorySeed[];
};

export const categoryPresets: Record<
  CategoryPresetId,
  { name: string; description: string; categories: CategorySeed[] }
> = {
  apparel: {
    name: '服装鞋包',
    description: '服装、鞋靴、箱包和配饰的常用分类',
    categories: [
      { code: 'apparel-women', name: '女装', children: [{ code: 'apparel-women-top', name: '上装', children: [{ code: 'apparel-women-top-tshirt', name: 'T恤' }, { code: 'apparel-women-top-shirt', name: '衬衫' }, { code: 'apparel-women-top-knit', name: '针织衫' }] }, { code: 'apparel-women-dress', name: '裙装', children: [{ code: 'apparel-women-dress-long', name: '连衣裙' }, { code: 'apparel-women-dress-skirt', name: '半身裙' }] }, { code: 'apparel-women-bottom', name: '下装', children: [{ code: 'apparel-women-bottom-jeans', name: '牛仔裤' }, { code: 'apparel-women-bottom-trousers', name: '休闲裤' }] }] },
      { code: 'apparel-men', name: '男装', children: [{ code: 'apparel-men-top', name: '上装', children: [{ code: 'apparel-men-top-tshirt', name: 'T恤' }, { code: 'apparel-men-top-shirt', name: '衬衫' }, { code: 'apparel-men-top-jacket', name: '夹克' }] }, { code: 'apparel-men-bottom', name: '下装', children: [{ code: 'apparel-men-bottom-jeans', name: '牛仔裤' }, { code: 'apparel-men-bottom-trousers', name: '西裤' }] }, { code: 'apparel-men-suit', name: '西装套装', children: [{ code: 'apparel-men-suit-jacket', name: '西装外套' }, { code: 'apparel-men-suit-vest', name: '西装马甲' }, { code: 'apparel-men-suit-set', name: '西装套装' }] }] },
      { code: 'apparel-shoes', name: '鞋靴', children: [{ code: 'apparel-shoes-sneaker', name: '运动鞋', children: [{ code: 'apparel-shoes-sneaker-running', name: '跑步鞋' }, { code: 'apparel-shoes-sneaker-casual', name: '休闲运动鞋' }] }, { code: 'apparel-shoes-casual', name: '休闲鞋', children: [{ code: 'apparel-shoes-casual-loafer', name: '乐福鞋' }, { code: 'apparel-shoes-casual-canvas', name: '帆布鞋' }] }, { code: 'apparel-shoes-boots', name: '靴子', children: [{ code: 'apparel-shoes-boots-short', name: '短靴' }, { code: 'apparel-shoes-boots-long', name: '长靴' }] }] },
      { code: 'apparel-bags', name: '箱包配饰', children: [{ code: 'apparel-bags-handbag', name: '手提包', children: [{ code: 'apparel-bags-handbag-tote', name: '托特包' }, { code: 'apparel-bags-handbag-shoulder', name: '单肩包' }] }, { code: 'apparel-bags-backpack', name: '双肩包', children: [{ code: 'apparel-bags-backpack-commute', name: '通勤双肩包' }, { code: 'apparel-bags-backpack-travel', name: '旅行双肩包' }] }, { code: 'apparel-bags-accessory', name: '饰品 / 配件', children: [{ code: 'apparel-bags-accessory-belt', name: '腰带' }, { code: 'apparel-bags-accessory-hat', name: '帽子' }] }] },
    ],
  },
  food: {
    name: '食品饮料',
    description: '零食、生鲜、饮料、调味品等常用分类',
    categories: [
      { code: 'food-snacks', name: '休闲食品', children: [{ code: 'food-snacks-candy', name: '糖果巧克力', children: [{ code: 'food-snacks-candy-candy', name: '糖果' }, { code: 'food-snacks-candy-chocolate', name: '巧克力' }] }, { code: 'food-snacks-biscuit', name: '饼干糕点', children: [{ code: 'food-snacks-biscuit-cookie', name: '饼干' }, { code: 'food-snacks-biscuit-cake', name: '糕点' }] }, { code: 'food-snacks-nuts', name: '坚果炒货', children: [{ code: 'food-snacks-nuts-mixed', name: '混合坚果' }, { code: 'food-snacks-nuts-seeds', name: '瓜子豆类' }] }] },
      { code: 'food-drinks', name: '饮料冲调', children: [{ code: 'food-drinks-water', name: '饮用水', children: [{ code: 'food-drinks-water-mineral', name: '矿泉水' }, { code: 'food-drinks-water-sparkling', name: '气泡水' }] }, { code: 'food-drinks-tea', name: '茶饮 / 咖啡', children: [{ code: 'food-drinks-tea-tea', name: '即饮茶' }, { code: 'food-drinks-tea-coffee', name: '咖啡' }] }, { code: 'food-drinks-milk', name: '乳饮品', children: [{ code: 'food-drinks-milk-milk', name: '牛奶' }, { code: 'food-drinks-milk-yogurt', name: '酸奶' }] }] },
      { code: 'food-fresh', name: '生鲜食材', children: [{ code: 'food-fresh-fruit', name: '水果', children: [{ code: 'food-fresh-fruit-local', name: '国产水果' }, { code: 'food-fresh-fruit-imported', name: '进口水果' }] }, { code: 'food-fresh-meat', name: '肉禽蛋品', children: [{ code: 'food-fresh-meat-pork', name: '猪牛羊肉' }, { code: 'food-fresh-meat-poultry', name: '禽类蛋品' }] }, { code: 'food-fresh-vegetable', name: '蔬菜', children: [{ code: 'food-fresh-vegetable-leafy', name: '叶菜' }, { code: 'food-fresh-vegetable-root', name: '根茎瓜果' }] }] },
      { code: 'food-pantry', name: '粮油调味', children: [{ code: 'food-pantry-rice', name: '米面粮油', children: [{ code: 'food-pantry-rice-rice', name: '大米杂粮' }, { code: 'food-pantry-rice-noodle', name: '面条面粉' }] }, { code: 'food-pantry-sauce', name: '调味品', children: [{ code: 'food-pantry-sauce-salt', name: '盐糖香料' }, { code: 'food-pantry-sauce-sauce', name: '酱料醋类' }] }, { code: 'food-pantry-instant', name: '方便食品', children: [{ code: 'food-pantry-instant-noodle', name: '方便面' }, { code: 'food-pantry-instant-meal', name: '速食料理' }] }] },
    ],
  },
  retail: {
    name: '通用零售',
    description: '适合杂货店、便利店和刚开始经营的门店',
    categories: [
      { code: 'retail-daily', name: '日用百货', children: [{ code: 'retail-daily-cleaning', name: '清洁用品', children: [{ code: 'retail-daily-cleaning-laundry', name: '洗衣清洁' }, { code: 'retail-daily-cleaning-household', name: '家居清洁' }] }, { code: 'retail-daily-paper', name: '纸品湿巾', children: [{ code: 'retail-daily-paper-tissue', name: '抽纸卷纸' }, { code: 'retail-daily-paper-wet', name: '湿巾' }] }, { code: 'retail-daily-storage', name: '收纳用品', children: [{ code: 'retail-daily-storage-box', name: '收纳盒' }, { code: 'retail-daily-storage-bag', name: '收纳袋' }] }] },
      { code: 'retail-home', name: '家居用品', children: [{ code: 'retail-home-kitchen', name: '厨房用品', children: [{ code: 'retail-home-kitchen-cookware', name: '锅具' }, { code: 'retail-home-kitchen-tableware', name: '餐具' }] }, { code: 'retail-home-textile', name: '家纺用品', children: [{ code: 'retail-home-textile-bedding', name: '床品' }, { code: 'retail-home-textile-towel', name: '毛巾浴巾' }] }, { code: 'retail-home-decoration', name: '家居装饰', children: [{ code: 'retail-home-decoration-light', name: '灯具' }, { code: 'retail-home-decoration-ornament', name: '摆件' }] }] },
      { code: 'retail-beauty', name: '个护美妆', children: [{ code: 'retail-beauty-skincare', name: '护肤品', children: [{ code: 'retail-beauty-skincare-face', name: '面部护理' }, { code: 'retail-beauty-skincare-body', name: '身体护理' }] }, { code: 'retail-beauty-cosmetics', name: '彩妆', children: [{ code: 'retail-beauty-cosmetics-base', name: '底妆' }, { code: 'retail-beauty-cosmetics-lip', name: '唇妆' }] }, { code: 'retail-beauty-personal', name: '个人护理', children: [{ code: 'retail-beauty-personal-oral', name: '口腔护理' }, { code: 'retail-beauty-personal-hair', name: '洗护发' }] }] },
      { code: 'retail-other', name: '其他商品', children: [{ code: 'retail-other-general', name: '通用商品', children: [{ code: 'retail-other-general-other', name: '其他未分类商品' }] }] },
    ],
  },
};

export function isCategoryPresetId(value: string): value is CategoryPresetId {
  return value in categoryPresets;
}
