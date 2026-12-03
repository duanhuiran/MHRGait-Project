// Every number on the page, with the table it comes from (AAAI-27 paper and supplement).
window.MHR = {
  // Table 1: model-based methods
  modelBased: {
    sustech: [['GaitGraph2', 18.6], ['GaitTR', 30.8], ['GPGait', 47.5], ['GPGait++', 48.8], ['SkeletonGait', 50.1], ['GaitContour', 55.5], ['MHRGait', 67.8, 1]],
    ccpg: [['GaitGraph2', 5.6], ['GaitTR', 17.5], ['GPGait', 50.8], ['GPGait++', 55.2], ['SkeletonGait', 60.4], ['MHRGait', 68.2, 1]],
  },
  // DeepGaitV2 silhouette backbone vs. MHRGait++ (Tables 2-6; mean Rank-1 where the table reports one)
  gains: [
    { bench: 'SUSTech1K', sub: 'Rank-1', base: 82.3, ours: 90.6 },
    { bench: 'CCPG', sub: 'mean Rank-1', base: 83.3, ours: 90.0 },
    { bench: 'CASIA-B*', sub: 'mean Rank-1', base: 87.6, ours: 94.6 },
    { bench: 'CCGR-MINI', sub: 'Rank-1', base: 39.4, ours: 41.6 },
    { bench: 'CCPG → CASIA-B*', sub: 'cross-dataset, mean', base: 64.0, ours: 76.9 },
    { bench: 'CCPG → SUSTech1K', sub: 'cross-dataset, Rank-1', base: 38.4, ours: 66.5 },
  ],
  // Table 2: SUSTech1K, eight conditions
  conditions: {
    names: ['Normal', 'Bag', 'Clothing', 'Carrying', 'Umbrella', 'Uniform', 'Occlusion', 'Night'],
    base: [87.4, 84.1, 53.4, 81.3, 86.1, 84.8, 88.5, 28.8],
    ours: [93.3, 92.0, 71.8, 89.8, 92.4, 92.7, 96.5, 57.2],
  },
  // Supp. Table 12: recognition networks, 30-frame input. [name, family, params M, GFLOPs, CCPG mean]
  cost: [
    ['GaitGraph2', 'skel', 0.35, 0.22, 5.6], ['GaitTR', 'skel', 0.51, 0.49, 17.5], ['GPGait', 'skel', 3.78, 2.03, 50.8],
    ['GPGait++', 'skel', 5.35, 3.52, 55.2], ['SkeletonGait', 'map', 8.45, 83.25, 60.4], ['MHRGait', 'mhr', 2.76, 0.69, 68.2],
    ['GaitSet', 'silh', 2.60, 6.52, 64.8], ['GaitPart', 'silh', 1.20, 6.40, 68.1], ['GaitGL', 'silh', 3.31, 25.24, 72.1],
    ['GaitBase', 'silh', 7.41, 70.69, 75.5], ['DeepGaitV2', 'silh', 8.45, 83.16, 83.3],
    ['BigGait', 'rgb', 30.78, 869.37, 87.2], ['GaitMax', 'rgb', 35.56, 1064.69, 89.6],
    ['XGait', 'multi', 20.12, 141.45, 77.4], ['SkeletonGait++', 'multi', 8.52, 96.02, 83.7], ['MultiGait++', 'multi', 11.51, 145.36, 87.6],
    ['Gait-X', 'multi', 14.94, 645.70, 88.6], ['DenoisingGait', 'multi', 10.27, 268.48, 89.5], ['MHRGait++', 'mhr', 11.20, 83.84, 90.0],
  ],
  families: {
    skel: 'Skeleton coord.', map: 'Skeleton map', silh: 'Silhouette', rgb: 'RGB video', multi: 'Multimodal', mhr: 'MHR (ours)',
  },
  // Table 6: trained on CCPG
  cross: {
    model: [['GaitGraph2', 6.5], ['GaitTR', 4.4], ['GPGait', 31.0], ['GPGait++', 49.2], ['SkeletonGait', 49.9], ['MHRGait', 68.7, 1]],
    fusion: [
      { target: 'CASIA-B*, mean', base: 64.0, ours: 76.9 },
      { target: 'CASIA-B*, clothing', base: 50.2, ours: 62.5 },
      { target: 'SUSTech1K, Rank-1', base: 38.4, ours: 66.5 },
      { target: 'SUSTech1K, clothing', base: 27.0, ours: 56.5 },
    ],
  },
  // Supp. Table 10: MHR weight alpha in MHRGait++ retrieval (CCPG mean / SUSTech1K Rank-1)
  alpha: {
    a: [0, 0.1, 1 / 9, 0.3, 0.5, 0.7, 0.9, 1],
    label: ['0', '0.1', '1/9', '0.3', '0.5', '0.7', '0.9', '1'],
    note: ['silhouettes only', '', 'equal-part retrieval', '', 'default', '', '', 'MHR pose only'],
    ccpg: [83.5, 85.1, 85.2, 88.0, 90.0, 89.4, 79.9, 65.5],
    sustech: [82.3, 84.6, 84.9, 88.4, 90.6, 90.0, 81.7, 68.0],
  },
  // Supp. Table 11, Tables 7 and 8 (SUSTech1K Rank-1 / CCPG mean)
  ablation: {
    group: [['MLP, flat 184-D', 21.3, 39.0], ['Mixer, flat 184-D', 42.1, 60.0], ['GNN, grouped', 61.3, 67.2], ['Mixer, grouped (ours)', 67.8, 68.2, 1]],
    hand: [['Body only', 59.8, 55.5], ['Body + hands', 67.8, 68.2, 1]],
    module: [['Grouped encoder', 63.8, 64.5], ['+ ASA', 65.6, 65.0], ['+ TAM', 65.7, 67.3], ['+ ASA + TAM', 67.8, 68.2, 1]],
  },
};
