import { useState } from 'react';
import { Card, Row, Col, Select, Input, Button, Tag, Image, Upload, DatePicker, Radio, Space, message, Typography, Divider, Empty, Steps, Tooltip, Badge, Alert, Segmented, Spin } from 'antd';
import { SendOutlined, UploadOutlined, PictureOutlined, RocketOutlined, ClockCircleOutlined, FileTextOutlined, CheckCircleOutlined, EyeOutlined, ThunderboltOutlined, ReloadOutlined } from '@ant-design/icons';
import { useAppStore } from '../../store';
import { useNavigate } from 'react-router-dom';
import type { PublishLog } from '../../types';

const { TextArea } = Input;
const { Text, Title } = Typography;

// ===== 平台配置 =====
const platforms = [
  { key: 'xiaohongshu', name: '小红书', icon: '📕', color: '#ff2442', enabled: true, contentLabel: '笔记', titleLimit: 20, contentLimit: 1000, tagLimit: 10, tagColor: 'red' },
  { key: 'douyin', name: '抖音', icon: '🎵', color: '#000', enabled: false, contentLabel: '视频', titleLimit: 30, contentLimit: 500, tagLimit: 5, tagColor: 'blue' },
  { key: 'kuaishou', name: '快手', icon: '🎬', color: '#ff6600', enabled: false, contentLabel: '作品', titleLimit: 30, contentLimit: 500, tagLimit: 5, tagColor: 'orange' },
  { key: 'tiktok', name: 'TikTok', icon: '🌐', color: '#000', enabled: false, contentLabel: 'Post', titleLimit: 100, contentLimit: 2200, tagLimit: 30, tagColor: 'purple' },
  { key: 'youtube', name: 'YouTube', icon: '▶️', color: '#ff0000', enabled: false, contentLabel: '视频', titleLimit: 100, contentLimit: 5000, tagLimit: 15, tagColor: 'red' },
  { key: 'instagram', name: 'Instagram', icon: '📷', color: '#e1306c', enabled: false, contentLabel: 'Post', titleLimit: 0, contentLimit: 2200, tagLimit: 30, tagColor: 'magenta' },
  { key: 'shipinhao', name: '视频号', icon: '📺', color: '#07c160', enabled: false, contentLabel: '动态', titleLimit: 20, contentLimit: 1000, tagLimit: 5, tagColor: 'green' },
];

// ===== AI 内容模板（Mock，后续对接后端 AI） =====
const aiTemplates: Record<string, { name: string; icon: string; desc: string; genTitle: (scene: string) => string; genContent: (scene: string) => string; genTags: (scene: string) => string[] }[]> = {
  xiaohongshu: [
    { name: '种草推荐', icon: '🛍️', desc: '适合好物分享、产品推荐', genTitle: (s) => `这个${s}真的绝了！闺蜜们冲`, genContent: (s) => `姐妹们～今天给大家分享一个超级好用的宝贝！\n\n✨ 亮点1：颜值超高，拿到手就爱了\n✨ 亮点2：性价比绝绝子\n✨ 亮点3：效果真的惊艳\n\n用了一个月的真实感受告诉你们，真的值得入手！\n\n💰 价格也很友好，学生党也能冲～\n\n你们觉得怎么样？评论区告诉我！`, genTags: (s) => ['好物推荐', '种草', s, '必买清单'] },
    { name: '教程攻略', icon: '📖', desc: '适合教学、步骤分享', genTitle: (s) => `3分钟学会${s}｜新手必看`, genContent: (s) => `超简单的${s}教程来啦！新手也能轻松学会～\n\nStep 1️⃣ 准备工作\n先准备好需要的工具和材料\n\nStep 2️⃣ 开始操作\n按照图片/视频中的步骤来\n\nStep 3️⃣ 细节调整\n注意这几个关键点\n\nStep 4️⃣ 完成！\n看效果是不是很棒？\n\n💡 小tips：初学者建议多练几次哦～`, genTags: (s) => ['教程', s, '新手必看', '干货分享'] },
    { name: '探店测评', icon: '🏪', desc: '适合线下探店、餐厅推荐', genTitle: (s) => `终于来了这家${s}！人均不到百`, genContent: (s) => `📍 今天来探这家超火的${s}！\n\n🌟 环境：装修很有氛围感，适合拍照打卡\n🍽️ 出品：每一道都很惊艳，食材新鲜\n💰 人均：不到100，性价比超高\n⏰ 营业时间：11:00-22:00\n\n🔥 推荐菜品：\n1. 招牌必点\n2. 隐藏菜单\n3. 甜品也绝了\n\n总结：强烈推荐！下次还来～`, genTags: (s) => ['探店', s, '美食推荐', '打卡'] },
    { name: '日常vlog', icon: '🎬', desc: '适合生活记录、日常分享', genTitle: (s) => `记录今天的${s}日常✨`, genContent: (s) => `今天是充实的一天～来记录一下日常！\n\n🌅 早上：\n起床做了一顿简单的早餐\n\n☀️ 下午：\n${s}真的很开心\n\n🌙 晚上：\n回家整理了一下，分享给你们看\n\n生活就是这些小确幸呀～\n你们今天做了什么呢？评论区聊聊💬`, genTags: (s) => ['日常', 'vlog', s, '生活记录'] },
    { name: '对比测评', icon: '⚖️', desc: '适合产品横评、对比分析', genTitle: (s) => `${s}红黑榜！踩雷vs真香`, genContent: (s) => `做了一期${s}的红黑榜合集！帮你们避雷～\n\n❌ 踩雷款：\n1. XX品牌 — 不推荐理由\n2. XX品牌 — 不推荐理由\n\n✅ 真香款：\n1. XX品牌 — 推荐理由\n2. XX品牌 — 推荐理由\n\n💡 总结：\n性价比最高的是第X款\n效果最好的是第X款\n\n你们用过哪款？评论区说说～`, genTags: (s) => ['测评', '红黑榜', s, '避雷指南'] },
  ],
};

export default function PublishPage() {
  const navigate = useNavigate();
  const { accounts, contents, addPublishLog, updateContentStatus } = useAppStore();

  const [platform, setPlatform] = useState('xiaohongshu');
  const pf = platforms.find((p) => p.key === platform)!;

  const activeAccounts = accounts.filter((a) => a.cookie_status === 'valid' || a.cookie_status === 'expiring');
  const readyContents = contents.filter((c) => c.status === 'ready');

  const [selectedAccount, setSelectedAccount] = useState<string>('');
  const [selectedContent, setSelectedContent] = useState<string>('');
  const [title, setTitle] = useState('');
  const [contentText, setContentText] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [publishMode, setPublishMode] = useState<'now' | 'scheduled'>('now');
  const [scheduledTime, setScheduledTime] = useState<string>('');
  const [publishing, setPublishing] = useState(false);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [customPrompt, setCustomPrompt] = useState('');

  const handleSelectContent = (contentId: string) => {
    setSelectedContent(contentId);
    // 只选素材，不自动填文案
    setTitle('');
    setContentText('');
    setTags([]);
    setSelectedTemplate('');
  };

  const addTag = () => {
    if (tagInput && !tags.includes(tagInput) && tags.length < pf.tagLimit) {
      setTags([...tags, tagInput]);
      setTagInput('');
    }
  };

  // AI 生成文案
  const handleAiGenerate = async (templateName: string) => {
    const ct = readyContents.find((c) => c.id === selectedContent);
    if (!ct) return;

    setAiGenerating(true);
    setSelectedTemplate(templateName);

    try {
      const resp = await fetch('http://localhost:3001/api/ai/generate-content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: platform,
          template: templateName,
          scene: ct.scene || ct.title,
          content_title: ct.title,
        }),
      });
      const data = await resp.json();
      if (data.success) {
        setTitle((data.title || '').slice(0, pf.titleLimit));
        setContentText((data.content || '').slice(0, pf.contentLimit));
        setTags((data.tags || []).map((t: string) => t.replace(/^#/, '')).slice(0, pf.tagLimit));
        message.success(`✨ AI 已生成「${templateName}」风格的${pf.contentLabel}文案`);
      } else {
        message.error('AI 生成失败: ' + (data.error || '未知错误'));
      }
    } catch {
      message.error('无法连接 AI 服务，请确认后端已启动');
    }
    setAiGenerating(false);
  };

  // 自定义 Prompt 生成
  const handleCustomGenerate = async () => {
    if (!customPrompt.trim()) { message.warning('请输入生成要求'); return; }
    if (!selectedContent) { message.warning('请先选择素材'); return; }

    setAiGenerating(true);
    setSelectedTemplate('custom');

    const ct = readyContents.find((c) => c.id === selectedContent);
    const scene = ct?.scene || ct?.title || '';

    try {
      const resp = await fetch('http://localhost:3001/api/ai/generate-content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: platform,
          template: 'custom',
          prompt: customPrompt,
          scene: scene,
          content_title: ct?.title || '',
        }),
      });
      const data = await resp.json();
      if (data.success) {
        setTitle((data.title || '').slice(0, pf.titleLimit));
        setContentText((data.content || '').slice(0, pf.contentLimit));
        setTags((data.tags || []).map((t: string) => t.replace(/^#/, '')).slice(0, pf.tagLimit));
        message.success(`✨ AI 已根据您的要求生成${pf.contentLabel}文案`);
      } else {
        message.error('AI 生成失败: ' + (data.error || '未知错误'));
      }
    } catch {
      message.error('无法连接 AI 服务，请确认后端已启动');
    }
    setAiGenerating(false);
  };

  const getStep = () => {
    if (!selectedAccount) return 0;
    if (!selectedContent) return 1;
    if (!title || !contentText) return 2;
    return 3;
  };

  const handlePublish = async () => {
    if (!selectedAccount) { message.error('请选择发布账号'); return; }
    if (!title.trim()) { message.error(`请输入${pf.contentLabel}标题`); return; }
    if (!contentText.trim()) { message.error(`请输入${pf.contentLabel}正文`); return; }

    setPublishing(true);
    const acc = accounts.find((a) => a.id === selectedAccount)!;
    const ct = readyContents.find((c) => c.id === selectedContent);

    try {
      const resp = await fetch('http://localhost:3001/api/xhs/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account_id: selectedAccount,
          title: title,
          content: contentText,
          tags: tags,
          media_urls: ct?.media_urls || [],
          content_type: ct?.content_type || 'image',
          publish_mode: publishMode,
          scheduled_time: publishMode === 'scheduled' ? scheduledTime : '',
        }),
      });
      const data = await resp.json();

      const log: PublishLog = {
        id: 'pub_' + Date.now(),
        content_id: selectedContent || 'manual_' + Date.now(),
        account_id: selectedAccount,
        account_name: acc.nickname,
        platform,
        title,
        content_text: contentText,
        content_type: ct?.content_type || 'image',
        cover_url: ct?.cover_url || 'https://picsum.photos/200/250?random=99',
        media_urls: ct?.media_urls || [],
        tags,
        publish_status: data.success ? (publishMode === 'scheduled' ? 'scheduled' : 'published') : 'failed',
        publish_time: data.success ? (publishMode === 'scheduled' ? scheduledTime : new Date().toLocaleString()) : undefined,
        scheduled_time: publishMode === 'scheduled' ? scheduledTime : undefined,
        xhs_note_url: data.xhs_note_url || undefined,
        error_message: data.error_message || undefined,
        stats: data.success && publishMode === 'now' ? { views: Math.floor(Math.random() * 500) + 100, likes: Math.floor(Math.random() * 50) + 5, collects: Math.floor(Math.random() * 30) + 2, comments: Math.floor(Math.random() * 10), shares: Math.floor(Math.random() * 5), interaction_rate: Math.random() * 5 + 5 } : { views: 0, likes: 0, collects: 0, comments: 0, shares: 0, interaction_rate: 0 },
        created_at: new Date().toLocaleString(),
      };

      addPublishLog(log);
      if (data.success && selectedContent) updateContentStatus(selectedContent, 'published');

      if (data.success) {
        message.success(publishMode === 'now' ? `🎉 发布成功！${pf.contentLabel}已上线${pf.name}` : `📅 已加入定时队列`);
        setTitle(''); setContentText(''); setTags([]); setSelectedContent(''); setSelectedTemplate('');
        navigate(`/publish/logs?logId=${encodeURIComponent(log.id)}&autoOpen=1`);
      } else {
        message.error('发布失败: ' + (data.error_message || '未知错误'));
      }
    } catch {
      message.error('无法连接发布服务，请确认后端已启动');
    }
    setPublishing(false);
  };

  const selectedContentData = readyContents.find((c) => c.id === selectedContent);
  const templates = aiTemplates[platform] || [];

  return (
    <div>
      {/* ===== 平台选择器 ===== */}
      <Card size="small" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Text strong style={{ marginRight: 8, whiteSpace: 'nowrap' }}>发布平台：</Text>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {platforms.map((p) => (
              <Tooltip key={p.key} title={!p.enabled ? `${p.name} 即将支持` : ''}>
                <Button size="small" type={platform === p.key ? 'primary' : 'default'} disabled={!p.enabled}
                  onClick={() => { setPlatform(p.key); setSelectedAccount(''); setSelectedContent(''); setTitle(''); setContentText(''); setTags([]); }}
                  style={platform === p.key ? { background: p.color, borderColor: p.color, fontWeight: 600 } : { opacity: p.enabled ? 1 : 0.5 }}>
                  {p.icon} {p.name}
                </Button>
              </Tooltip>
            ))}
          </div>
        </div>
      </Card>

      {/* ===== 发布进度 ===== */}
      <Card size="small" style={{ marginBottom: 16 }}>
        <Steps size="small" current={getStep()} items={[
          { title: '选择账号', icon: <Badge dot={!selectedAccount} offset={[-2, 0]}><span>👤</span></Badge> },
          { title: '选择素材', icon: <PictureOutlined /> },
          { title: 'AI生成文案', icon: <ThunderboltOutlined /> },
          { title: '发布', icon: <RocketOutlined /> },
        ]} />
      </Card>

      <Row gutter={20}>
        <Col span={15}>
          <Card title={<span>{pf.icon} 发布到{pf.name}</span>} extra={<Button type="link" onClick={() => navigate('/publish/logs')}>📋 发布日志 →</Button>}>

            {/* Step 1: 选择账号 */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <Text strong>Step 1 · 选择发布账号</Text>
                <Text type="secondary" style={{ fontSize: 12 }}>{activeAccounts.length} 个可用</Text>
              </div>
              {activeAccounts.length === 0 ? (
                <Alert message={`暂无可用的${pf.name}账号`} description={<span>请先到 <a onClick={() => navigate('/accounts')}>账号矩阵管理</a> 托管账号</span>} type="warning" showIcon />
              ) : (
                <Select placeholder={`选择${pf.name}账号...`} value={selectedAccount || undefined} onChange={setSelectedAccount} style={{ width: '100%' }} size="large"
                  options={activeAccounts.map((a) => ({ value: a.id, label: <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><span>{pf.icon} {a.nickname}</span><span style={{ fontSize: 12, color: '#6b7280' }}><Tag color={a.cookie_status === 'valid' ? 'green' : 'orange'} style={{ fontSize: 11 }}>{a.cookie_status === 'valid' ? '正常' : '即将过期'}</Tag> 粉丝 {a.fans_count >= 10000 ? (a.fans_count / 10000).toFixed(1) + '万' : a.fans_count}</span></div> }))} />
              )}
            </div>

            {/* Step 2: 选择素材 */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <Text strong>Step 2 · 选择素材</Text>
                <Text type="secondary" style={{ fontSize: 12 }}>来自内容生产工作台 · {readyContents.length}组素材</Text>
              </div>
              {readyContents.length === 0 ? (
                <Empty description="暂无素材，请先在内容生产工作台生成" image={Empty.PRESENTED_IMAGE_SIMPLE} />
              ) : (
                <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 8 }}>
                  {readyContents.map((ct) => (
                    <div key={ct.id} onClick={() => handleSelectContent(ct.id)}
                      style={{ minWidth: 140, cursor: 'pointer', borderRadius: 10, overflow: 'hidden', border: selectedContent === ct.id ? `2px solid ${pf.color}` : '2px solid #f0f0f0', transition: 'all 0.2s', position: 'relative', background: '#fff' }}>
                      <img src={ct.cover_url} alt="" style={{ width: '100%', height: 120, objectFit: 'cover' }} />
                      <div style={{ padding: '8px 10px' }}>
                        <div style={{ fontSize: 12, fontWeight: 500, marginBottom: 4, color: '#374151' }}>{ct.title}</div>
                        <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
                          <Tag style={{ fontSize: 10, margin: 0 }}>{ct.content_type === 'image' ? `📷 ${ct.media_count || ct.media_urls.length}张` : '🎬 视频'}</Tag>
                          {ct.virtual_person_name && <Tag color="blue" style={{ fontSize: 10, margin: 0 }}>{ct.virtual_person_name}</Tag>}
                          {ct.scene && <Tag color="default" style={{ fontSize: 10, margin: 0 }}>{ct.scene}</Tag>}
                        </div>
                      </div>
                      {selectedContent === ct.id && <CheckCircleOutlined style={{ position: 'absolute', top: 6, right: 6, color: '#fff', fontSize: 20, filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.5))' }} />}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Divider style={{ margin: '12px 0' }} />

            {/* Step 3: AI 生成文案 */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <Text strong>Step 3 · AI 生成{pf.contentLabel}文案</Text>
                {selectedContent && <Tag color="blue">素材: {selectedContentData?.title}</Tag>}
              </div>

              {!selectedContent ? (
                <Alert message="请先选择素材" description="选择素材后，AI 将根据素材内容 + 发布场景，自动生成适合该平台的文案" type="info" showIcon />
              ) : (
                <>
                  {/* AI 模板选择 */}
                  <Card size="small" style={{ background: '#fafbff', marginBottom: 12, border: '1px solid #e8ecf4' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <Text style={{ fontSize: 13, fontWeight: 500 }}>🤖 快速选择内容模板，AI 一键生成</Text>
                      {title && <Button size="small" icon={<ReloadOutlined />} onClick={() => { setTitle(''); setContentText(''); setTags([]); setSelectedTemplate(''); setCustomPrompt(''); }}>清空重选</Button>}
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {templates.map((tpl) => (
                        <Button key={tpl.name} size="small"
                          type={selectedTemplate === tpl.name ? 'primary' : 'default'}
                          icon={<ThunderboltOutlined />}
                          loading={aiGenerating && selectedTemplate === tpl.name}
                          onClick={() => handleAiGenerate(tpl.name)}
                          style={selectedTemplate === tpl.name ? { background: pf.color, borderColor: pf.color } : {}}>
                          {tpl.icon} {tpl.name}
                        </Button>
                      ))}
                    </div>
                    {selectedTemplate && !aiGenerating && (
                      <div style={{ marginTop: 8, fontSize: 12, color: '#52c41a' }}>
                        ✅ {selectedTemplate === 'custom' ? '已根据自定义要求生成' : `已使用「${selectedTemplate}」模板生成`}，可直接编辑修改
                      </div>
                    )}

                    {/* 自定义 Prompt */}
                    <Divider style={{ margin: '12px 0', fontSize: 12 }} dashed plain>或 输入自定义要求</Divider>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <TextArea
                        value={customPrompt}
                        onChange={(e) => setCustomPrompt(e.target.value)}
                        placeholder={`告诉 AI 你想要什么风格的${pf.contentLabel}，例如：\n· 用闺蜜聊天的口吻，重点推荐产品的性价比\n· 写一篇探店打卡风，突出环境氛围和招牌菜\n· 先抛痛点再给方案，适合干货科普类`}
                        rows={3}
                        style={{ flex: 1, fontSize: 13, resize: 'none' }}
                      />
                      <Button
                        type="primary"
                        icon={<ThunderboltOutlined />}
                        onClick={handleCustomGenerate}
                        loading={aiGenerating && selectedTemplate === 'custom'}
                        style={{ height: 'auto', minWidth: 100, background: pf.color, borderColor: pf.color }}
                      >
                        AI 生成
                      </Button>
                    </div>
                    <div style={{ marginTop: 6, fontSize: 11, color: '#9ca3af' }}>
                      💡 AI 会分析素材内容，结合{pf.name}爆款笔记规律和您的要求，一键生成标题 + 正文 + 话题标签
                    </div>
                  </Card>

                  {/* 标题 */}
                  <div style={{ marginBottom: 14 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <Text style={{ fontSize: 13 }}>{pf.contentLabel}标题</Text>
                      <Text type={title.length >= pf.titleLimit ? 'danger' : 'secondary'} style={{ fontSize: 12 }}>{title.length}/{pf.titleLimit}字</Text>
                    </div>
                    <Input value={title} onChange={(e) => setTitle(e.target.value.slice(0, pf.titleLimit))} placeholder={`输入或由 AI 生成${pf.contentLabel}标题...`} maxLength={pf.titleLimit} size="large" />
                  </div>

                  {/* 正文 */}
                  <div style={{ marginBottom: 14 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <Text style={{ fontSize: 13 }}>{pf.contentLabel}正文</Text>
                      <Text type={contentText.length >= pf.contentLimit ? 'danger' : 'secondary'} style={{ fontSize: 12 }}>{contentText.length}/{pf.contentLimit}字</Text>
                    </div>
                    <TextArea value={contentText} onChange={(e) => setContentText(e.target.value.slice(0, pf.contentLimit))} placeholder={`输入或由 AI 生成${pf.contentLabel}正文...`} rows={8} maxLength={pf.contentLimit} showCount />
                  </div>

                  {/* 标签 */}
                  <div style={{ marginBottom: 14 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <Text style={{ fontSize: 13 }}>话题标签</Text>
                      <Text type={tags.length >= pf.tagLimit ? 'danger' : 'secondary'} style={{ fontSize: 12 }}>{tags.length}/{pf.tagLimit}</Text>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                      {tags.map((t) => <Tag key={t} closable onClose={() => setTags(tags.filter((x) => x !== t))} color={pf.tagColor}>#{t}</Tag>)}
                    </div>
                    <Space.Compact style={{ width: '100%' }}>
                      <Input value={tagInput} onChange={(e) => setTagInput(e.target.value)} placeholder="输入标签按回车" onPressEnter={addTag} disabled={tags.length >= pf.tagLimit} />
                      <Button onClick={addTag} disabled={tags.length >= pf.tagLimit}>添加</Button>
                    </Space.Compact>
                  </div>

                  {/* 素材预览 */}
                  <div style={{ marginBottom: 14 }}>
                    <Text style={{ fontSize: 13 }}>素材预览</Text>
                    <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                      {selectedContentData?.media_urls.map((url, i) => (
                        <Image key={i} src={url} width={68} height={68} style={{ borderRadius: 8, objectFit: 'cover' }} />
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            {selectedContent && (
              <>
                <Divider style={{ margin: '12px 0' }} />
                <div style={{ marginBottom: 6 }}><Text strong>Step 4 · 发布设置</Text></div>
                <div style={{ marginBottom: 16 }}>
                  <Radio.Group value={publishMode} onChange={(e) => setPublishMode(e.target.value)} style={{ marginBottom: 8 }}>
                    <Radio.Button value="now"><RocketOutlined /> 立即发布</Radio.Button>
                    <Radio.Button value="scheduled"><ClockCircleOutlined /> 定时发布</Radio.Button>
                  </Radio.Group>
                  {publishMode === 'scheduled' && <DatePicker showTime style={{ marginLeft: 12, width: 220 }} onChange={(_, ds) => setScheduledTime(ds as string)} placeholder="选择发布时间" />}
                </div>
                <Button type="primary" size="large" icon={publishMode === 'now' ? <SendOutlined /> : <ClockCircleOutlined />} onClick={handlePublish} loading={publishing} block
                  disabled={!title || !contentText}
                  style={{ height: 50, fontSize: 16, background: (!title || !contentText) ? '#d9d9d9' : pf.color, borderColor: (!title || !contentText) ? '#d9d9d9' : pf.color }}>
                  {publishMode === 'now' ? `${pf.icon} 立即发布到${pf.name}` : `📅 加入${pf.name}定时队列`}
                </Button>
              </>
            )}
          </Card>
        </Col>

        {/* ===== 右侧预览 ===== */}
        <Col span={9}>
          <Card title={<span>{pf.icon} {pf.name}{pf.contentLabel}预览</span>} style={{ position: 'sticky', top: 24 }} extra={<Tag color={pf.tagColor}>{pf.name}</Tag>}>
            <div style={{ background: '#f9f9f9', borderRadius: 16, padding: 16, maxWidth: 320, margin: '0 auto', border: '1px solid #f0f0f0' }}>
              {selectedAccount && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                  <div style={{ width: 28, height: 28, borderRadius: '50%', background: pf.color, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 12, fontWeight: 600 }}>
                    {accounts.find((a) => a.id === selectedAccount)?.nickname?.charAt(0) || '?'}
                  </div>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 500 }}>{accounts.find((a) => a.id === selectedAccount)?.nickname || '未选择'}</div>
                    <div style={{ fontSize: 10, color: '#9ca3af' }}>刚刚</div>
                  </div>
                </div>
              )}
              {selectedContentData?.cover_url ? (
                <Image src={selectedContentData.cover_url} style={{ width: '100%', borderRadius: 10 }} preview={false} />
              ) : (
                <div style={{ width: '100%', height: 200, background: '#e5e7eb', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 8 }}>
                  <PictureOutlined style={{ fontSize: 36, color: '#bbb' }} />
                  <span style={{ fontSize: 12, color: '#bbb' }}>选择素材后显示封面</span>
                </div>
              )}
              <Title level={5} style={{ marginTop: 12, marginBottom: 6, fontSize: 15 }}>{title || `${pf.contentLabel}标题预览`}</Title>
              <Text style={{ fontSize: 13, color: '#374151', whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>
                {contentText ? contentText.slice(0, 120) + (contentText.length > 120 ? '...' : '') : `${pf.contentLabel}正文预览...`}
              </Text>
              {tags.length > 0 && <div style={{ marginTop: 10 }}>{tags.map((t) => <Tag key={t} color={pf.tagColor} style={{ fontSize: 11, marginBottom: 4 }}>#{t}</Tag>)}</div>}
              <Divider style={{ margin: '12px 0' }} />
              <div style={{ display: 'flex', justifyContent: 'space-around', color: '#9ca3af', fontSize: 13 }}>
                <span>❤️ 0</span><span>⭐ 0</span><span>💬 0</span><span>↗️ 0</span>
              </div>
            </div>
            <div style={{ marginTop: 16, padding: 12, background: '#fafafa', borderRadius: 8, fontSize: 12, color: '#6b7280' }}>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>{pf.icon} {pf.name}发布规则</div>
              <div>· 标题最长 {pf.titleLimit} 字 · 正文最长 {pf.contentLimit} 字</div>
              <div>· 最多 {pf.tagLimit} 个话题标签 · 图片建议 3:4 竖版</div>
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
