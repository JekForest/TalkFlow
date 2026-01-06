import { Router, type Router as RouterType } from 'express';
import { readFileSync } from 'fs';
import yaml from 'js-yaml';

const router: RouterType = Router();

const DASHSCOPE_API_KEY = process.env.DASHSCOPE_API_KEY;

if (!DASHSCOPE_API_KEY) {
  console.warn('Warning: DASHSCOPE_API_KEY is not set. Summarization will fail.');
}

// Load prompts configuration
const promptsConfig = yaml.load(
  readFileSync('./src/config/prompts.yaml', 'utf8')
) as any;

interface HistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

interface SummarizeRequestBody {
  history: HistoryItem[];
  previousSummary?: string;
}

router.post('/summarize', async (req, res) => {
  try {
    const { history, previousSummary } = req.body as SummarizeRequestBody;

    if (!history || !Array.isArray(history) || history.length === 0) {
      return res.json({ summary: previousSummary || '' });
    }

    // 从配置文件读取 prompt
    const { system: systemPrompt, userTemplate, model } = promptsConfig.summarization;

    // 构造对话历史文本
    const historyText = history
      .map((h: HistoryItem) => `${h.role === 'user' ? 'User' : 'AI'}: ${h.text}`)
      .join('\n');

    // 使用模板替换变量
    const userContent = userTemplate
      .replace('{previousSummary}', previousSummary || '无')
      .replace('{history}', historyText);

    const response = await fetch('https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${DASHSCOPE_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model,
        input: {
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userContent }
          ]
        },
        parameters: {
          result_format: 'text'
        }
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error('DashScope API Error:', errText);
      throw new Error(`API responded with ${response.status}`);
    }

    const data = await response.json() as { output?: { text?: string } };
    const summary = data?.output?.text || previousSummary || '';

    res.json({ summary });

  } catch (error: any) {
    console.error('Summarize error:', error);
    res.status(500).json({ error: 'Failed to generate summary', details: error.message });
  }
});

export default router;
