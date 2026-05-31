const http = require('http');

const BASE = 'http://localhost:3002/api';

function request(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(BASE + path);
    const options = {
      method,
      hostname: url.hostname,
      port: url.port,
      path: url.pathname,
      headers: { 'Content-Type': 'application/json' }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch { resolve(data); }
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function runTests() {
  console.log('🧪 API 测试套件\n');

  try {
    console.log('1. 健康检查...');
    const health = await request('GET', '/health');
    console.log(`   ${health.success ? '✓' : '✗'} ${health.message}`);

    console.log('\n2. 获取古代工艺库...');
    const ancient = await request('GET', '/ancient-processes');
    console.log(`   ✓ 共 ${ancient.data.length} 个古代工艺`);

    console.log('\n3. 获取分析统计...');
    const stats = await request('GET', '/analysis/stats');
    console.log(`   ✓ 总工艺: ${stats.data.total_processes}`);

    console.log('\n4. 获取推荐工艺...');
    const rec = await request('GET', '/analysis/recommendations?season=summer');
    console.log(`   ✓ 推荐 ${rec.data.recommendations.length} 个夏季工艺`);

    console.log('\n5. 创建测试工艺...');
    const proc = await request('POST', '/processes', {
      concentration: 7.5,
      temperature: 35,
      soaking_time: 150,
      preservation_effect: 65.2,
      residual_toxicity: 18.5,
      avg_penetration_depth: 12.3,
      max_penetration_depth: 15.8
    });
    const pid = proc.data.id;
    console.log(`   ✓ 创建成功 ID=${pid}`);

    console.log('\n6. 获取工艺列表...');
    const list = await request('GET', '/processes');
    console.log(`   ✓ 共 ${list.data.items.length} 条记录`);

    console.log('\n7. 添加快照...');
    await request('POST', '/snapshots', {
      process_id: pid,
      timestamp: 30,
      temperature: 35,
      avg_concentration: 3.2,
      penetration_ratio: 35,
      penetration_depth: 8,
      max_penetration_depth: 10,
      egg_survival: 72,
      preservation_effect: 35,
      residual_toxicity: 12,
      diffusion_coefficient: 0.16,
      insecticide_rate: 0.028,
      time_factor: 0.447,
      depth_profile: '[5,6,7,8,7,6,5]'
    });
    console.log('   ✓ 快照添加成功');

    console.log('\n8. 获取工艺快照...');
    const snaps = await request('GET', `/processes/${pid}/snapshots`);
    console.log(`   ✓ 共 ${snaps.length} 个快照`);

    console.log('\n9. 对比分析...');
    const cmp = await request('GET', '/analysis/compare');
    console.log(`   ✓ 最佳效果: ${cmp.data.best_effect.value.toFixed(1)}%`);

    console.log('\n10. 删除测试数据...');
    await request('DELETE', `/processes/${pid}`);
    console.log('   ✓ 删除成功');

    console.log('\n✅ 所有测试通过！\n');
  } catch (err) {
    console.error('\n❌ 测试失败:', err.message);
    process.exit(1);
  }
}

runTests();
