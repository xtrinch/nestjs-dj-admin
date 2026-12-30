export function buildOrderDate(index: number): Date {
  return new Date(Date.UTC(2026, 3, 1 + (index % 28)));
}

export function buildFulfillmentAt(index: number): Date | null {
  if (index % 4 === 0) {
    return null;
  }

  return new Date(Date.UTC(2026, 3, 1 + (index % 28), 9 + (index % 8), 30));
}

export function buildDeliveryTime(index: number): string | null {
  if (index % 5 === 0) {
    return null;
  }

  const hour = 8 + (index % 9);
  const minute = index % 2 === 0 ? '00' : '30';
  return `${String(hour).padStart(2, '0')}:${minute}`;
}

export function buildInternalNote(index: number): string {
  const notes = [
    'Call before delivery.',
    'Gift order. Do not include invoice in the parcel.',
    'Customer requested split fulfillment if stock is low.',
    '',
  ];

  return notes[index % notes.length];
}

export function buildDemoProductDefs(): Array<{
  sku: string;
  name: string;
  categoryNames: string[];
  unitPrice: number;
  unitsInStock: number;
  discontinued: boolean;
}> {
  const products = [
    ['NW-001', 'Chai', ['Beverages']],
    ['NW-002', 'Chang', ['Beverages']],
    ['NW-003', 'Aniseed Syrup', ['Condiments']],
    ['NW-004', 'Chef Anton Gumbo Mix', ['Condiments']],
    ['NW-005', 'Grandmas Boysenberry Spread', ['Condiments']],
    ['NW-006', 'Chocolate Biscuits', ['Confections']],
    ['NW-007', 'Scottish Longbreads', ['Confections']],
    ['NW-008', 'Dried Pears', ['Produce']],
    ['NW-009', 'Tofu', ['Produce']],
    ['NW-010', 'Ikura', ['Seafood']],
    ['NW-011', 'Konbu', ['Seafood']],
    ['NW-012', 'Boston Crab Meat', ['Seafood', 'Condiments']],
  ] as const;

  return products.map(([sku, name, categoryNames], index) => ({
    sku,
    name,
    categoryNames: [...categoryNames],
    unitPrice: Number((12.5 + index * 3.85).toFixed(2)),
    unitsInStock: 8 + index * 3,
    discontinued: index === products.length - 1,
  }));
}

export function buildDemoCategoryDefs(): Array<{ name: string; description: string }> {
  return [
    { name: 'Beverages', description: 'Soft drinks, coffees, teas, beers, and ales.' },
    { name: 'Condiments', description: 'Sweet and savory sauces, relishes, spreads, and seasonings.' },
    { name: 'Confections', description: 'Desserts, candies, and sweet baked goods.' },
    { name: 'Produce', description: 'Dried fruit and bean curd.' },
    { name: 'Seafood', description: 'Seaweed and fish products.' },
  ];
}
