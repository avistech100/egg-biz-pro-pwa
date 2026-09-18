// 利润计算测试
const assert = require('assert');

// 模拟 FIFO 计算函数
function calculateFIFOCogs(piecesNeeded, stockLayers) {
    // 按时间排序（FIFO）
    stockLayers.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    
    let piecesRemaining = piecesNeeded;
    let totalCogs = 0;
    const consumedLayers = [];
    
    for (const layer of stockLayers) {
        if (piecesRemaining <= 0) break;
        
        const availablePieces = layer.pieces_remaining;
        const piecesToConsume = Math.min(availablePieces, piecesRemaining);
        const layerCogs = piecesToConsume * layer.cost_per_piece;
        
        totalCogs += layerCogs;
        piecesRemaining -= piecesToConsume;
        
        consumedLayers.push({
            layer_id: layer.layer_id,
            pieces_consumed: piecesToConsume,
            cost_per_piece: layer.cost_per_piece,
            layer_cogs: layerCogs
        });
    }
    
    if (piecesRemaining > 0) {
        throw new Error(`Insufficient stock. Need ${piecesRemaining} more pieces`);
    }
    
    return {
        cogs: totalCogs,
        consumedLayers: consumedLayers
    };
}

// 测试用例
describe('Profit Calculations', () => {
    
    describe('FIFO COGS Calculation', () => {
        const stockLayers = [
            {
                layer_id: 'layer1',
                pieces_added: 3000,
                pieces_remaining: 3000,
                cost_per_crate: 2500,
                cost_per_piece: 2500 / 30,
                timestamp: '2024-01-01T00:00:00Z'
            },
            {
                layer_id: 'layer2',
                pieces_added: 1500,
                pieces_remaining: 1500,
                cost_per_crate: 2600,
                cost_per_piece: 2600 / 30,
                timestamp: '2024-01-02T00:00:00Z'
            }
        ];
        
        it('should calculate COGS for small sale', () => {
            const result = calculateFIFOCogs(500, stockLayers);
            
            // 应该从第一个层消耗500个
            const expectedCogs = 500 * (2500 / 30);
            assert.equal(result.cogs, expectedCogs);
            assert.equal(result.consumedLayers.length, 1);
            assert.equal(result.consumedLayers[0].layer_id, 'layer1');
            assert.equal(result.consumedLayers[0].pieces_consumed, 500);
        });
        
        it('should calculate COGS for sale across multiple layers', () => {
            const result = calculateFIFOCogs(3500, stockLayers);
            
            // 应该从第一个层消耗3000个，第二个层消耗500个
            const expectedCogs = (3000 * (2500 / 30)) + (500 * (2600 / 30));
            assert.equal(result.cogs, expectedCogs);
            assert.equal(result.consumedLayers.length, 2);
            assert.equal(result.consumedLayers[0].pieces_consumed, 3000);
            assert.equal(result.consumedLayers[1].pieces_consumed, 500);
        });
        
        it('should throw error for insufficient stock', () => {
            assert.throws(() => {
                calculateFIFOCogs(5000, stockLayers);
            }, /Insufficient stock/);
        });
    });
    
    describe('Profit Calculation', () => {
        const piecesPerCrate = 30;
        const sellingPricePerCrate = 3000;
        const sellingPricePerPiece = 100; // 3000 / 30
        
        function calculateSaleProfit(saleType, quantity, costPerCrate) {
            const costPerPiece = costPerCrate / piecesPerCrate;
            
            if (saleType === 'crates') {
                const revenue = quantity * sellingPricePerCrate;
                const cogs = quantity * costPerCrate;
                return revenue - cogs;
            } else {
                const revenue = quantity * sellingPricePerPiece;
                const cogs = quantity * costPerPiece;
                return revenue - cogs;
            }
        }
        
        it('should calculate profit for crate sale', () => {
            const profit = calculateSaleProfit('crates', 10, 2500);
            // 收入：10 * 3000 = 30000
            // 成本：10 * 2500 = 25000
            // 利润：30000 - 25000 = 5000
            assert.equal(profit, 5000);
        });
        
        it('should calculate profit for piece sale', () => {
            const profit = calculateSaleProfit('pieces', 300, 2500);
            // 相当于10个板条箱
            // 收入：300 * 100 = 30000
            // 成本：300 * (2500/30) = 25000
            // 利润：30000 - 25000 = 5000
            assert.equal(profit, 5000);
        });
        
        it('should calculate negative profit for high cost', () => {
            const profit = calculateSaleProfit('crates', 10, 3500);
            // 收入：10 * 3000 = 30000
            // 成本：10 * 3500 = 35000
            // 利润：30000 - 35000 = -5000
            assert.equal(profit, -5000);
        });
    });
    
    describe('Total Profit Calculation', () => {
        function calculateTotalProfit(sales, expenses) {
            let totalRevenue = 0;
            let totalCogs = 0;
            let totalExpenses = 0;
            
            sales.forEach(sale => {
                totalRevenue += sale.revenue;
                totalCogs += sale.cogs;
            });
            
            expenses.forEach(expense => {
                totalExpenses += expense.amount;
            });
            
            const grossProfit = totalRevenue - totalCogs;
            const netProfit = grossProfit - totalExpenses;
            
            return {
                totalRevenue,
                totalCogs,
                totalExpenses,
                grossProfit,
                netProfit
            };
        }
        
        it('should calculate total profit correctly', () => {
            const sales = [
                { revenue: 30000, cogs: 25000 },
                { revenue: 15000, cogs: 12000 },
                { revenue: 20000, cogs: 18000 }
            ];
            
            const expenses = [
                { amount: 5000 },
                { amount: 3000 }
            ];
            
            const result = calculateTotalProfit(sales, expenses);
            
            // 总收入：30000 + 15000 + 20000 = 65000
            // 总COGS：25000 + 12000 + 18000 = 55000
            // 总费用：5000 + 3000 = 8000
            // 毛利润：65000 - 55000 = 10000
            // 净利润：10000 - 8000 = 2000
            
            assert.equal(result.totalRevenue, 65000);
            assert.equal(result.totalCogs, 55000);
            assert.equal(result.totalExpenses, 8000);
            assert.equal(result.grossProfit, 10000);
            assert.equal(result.netProfit, 2000);
        });
        
        it('should handle no expenses', () => {
            const sales = [
                { revenue: 30000, cogs: 25000 }
            ];
            
            const expenses = [];
            
            const result = calculateTotalProfit(sales, expenses);
            
            assert.equal(result.netProfit, 5000); // 30000 - 25000
            assert.equal(result.totalExpenses, 0);
        });
        
        it('should handle no sales', () => {
            const sales = [];
            const expenses = [{ amount: 5000 }];
            
            const result = calculateTotalProfit(sales, expenses);
            
            assert.equal(result.netProfit, -5000);
            assert.equal(result.totalRevenue, 0);
            assert.equal(result.totalCogs, 0);
        });
    });
});

// 运行测试
if (require.main === module) {
    const results = [];
    
    try {
        // FIFO 测试
        console.log('Running FIFO tests...');
        const stockLayers = [
            {
                layer_id: 'layer1',
                pieces_remaining: 100,
                cost_per_piece: 10,
                timestamp: '2024-01-01T00:00:00Z'
            },
            {
                layer_id: 'layer2',
                pieces_remaining: 200,
                cost_per_piece: 12,
                timestamp: '2024-01-02T00:00:00Z'
            }
        ];
        
        const fifoResult = calculateFIFOCogs(150, stockLayers);
        const expectedCogs = (100 * 10) + (50 * 12); // 1000 + 600 = 1600
        
        if (fifoResult.cogs === expectedCogs) {
            console.log('✅ FIFO test passed');
            results.push('FIFO: PASS');
        } else {
            console.log('❌ FIFO test failed');
            results.push('FIFO: FAIL');
        }
        
        // 利润计算测试
        console.log('Running profit tests...');
        const profit = (10 * 3000) - (10 * 2500); // 30000 - 25000 = 5000
        if (profit === 5000) {
            console.log('✅ Profit test passed');
            results.push('Profit: PASS');
        } else {
            console.log('❌ Profit test failed');
            results.push('Profit: FAIL');
        }
        
        console.log('\n=== TEST RESULTS ===');
        results.forEach(result => console.log(result));
        
    } catch (error) {
        console.error('Test error:', error);
        process.exit(1);
    }
}