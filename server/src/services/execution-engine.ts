import { executeLLM as callOpenAI } from './ai-provider.js';

interface Node {
  id: string;
  type: string;
  data: Record<string, unknown>;
}

interface Edge {
  id: string;
  source: string;
  target: string;
}

interface Workflow {
  id: string;
  userId?: string;
  nodes: Node[];
  edges: Edge[];
}

interface ExecutionContext {
  inputs: Record<string, unknown>;
  outputs: Record<string, unknown>;
  logs: Array<{ nodeId: string; input: unknown; output: unknown; timestamp: string }>;
  userId?: string;
}

type NodeExecutor = (node: Node, context: ExecutionContext) => Promise<unknown>;

const executeTrigger: NodeExecutor = async (node, context) => {
  const triggerType = node.data.triggerType as string || 'manual';
  const input = context.inputs[triggerType] || { triggered: true, timestamp: new Date().toISOString() };
  return { trigger: triggerType, ...input };
};

const executeLLM: NodeExecutor = async (node, context) => {
  const action = node.data.action as string || 'custom';
  const prompt = node.data.prompt as string || '';
  const model = node.data.model as string || 'gpt-4';
  const input = context.outputs[node.id.replace(/-[^-]+$/, '')] || { text: 'Sample input text' };
  
  const inputText = typeof input === 'string' ? input : JSON.stringify(input);
  
  const llmData = {
    action,
    prompt,
    model,
    _inputText: inputText,
  };
  
  let result;
  if (context.userId) {
    const aiResult = await callOpenAI(llmData, context.userId);
    result = {
      action,
      prompt,
      model: aiResult.model,
      input: inputText,
      output: aiResult.output,
      usage: aiResult.usage,
      timestamp: new Date().toISOString(),
    };
  } else {
    result = {
      action,
      prompt,
      model,
      input: inputText,
      output: `[Simulated LLM ${action}] Processed: ${inputText.substring(0, 100)}`,
      timestamp: new Date().toISOString(),
    };
  }
  
  return result;
};

const executeEmail: NodeExecutor = async (node, context) => {
  const to = node.data.to as string || '';
  const subject = node.data.subject as string || '';
  const body = node.data.body as string || '';
  
  const prevOutput = Object.values(context.outputs).pop();
  
  const result = {
    to,
    subject,
    body: body || JSON.stringify(prevOutput),
    status: 'sent',
    timestamp: new Date().toISOString(),
  };
  
  return result;
};

const executeDB: NodeExecutor = async (node, context) => {
  const table = node.data.table as string || 'workflow_data';
  const prevOutput = Object.values(context.outputs).pop();
  
  const result = {
    table,
    data: prevOutput,
    status: 'saved',
    timestamp: new Date().toISOString(),
  };
  
  return result;
};

const executeHTTP: NodeExecutor = async (node, context) => {
  const url = node.data.url as string || '';
  const method = node.data.method as string || 'POST';
  const body = node.data.body as string || '';
  
  const prevOutput = Object.values(context.outputs).pop();
  
  const result = {
    url,
    method,
    body: body || JSON.stringify(prevOutput),
    status: 'success',
    statusCode: 200,
    response: { success: true },
    timestamp: new Date().toISOString(),
  };
  
  return result;
};

const executeCondition: NodeExecutor = async (node, context) => {
  const condition = node.data.condition as string || '';
  const prevOutput = Object.values(context.outputs).pop();
  
  let result: boolean;
  if (condition.includes('positive') || condition.includes('>')) {
    result = true;
  } else {
    result = Math.random() > 0.5;
  }
  
  return {
    condition,
    evaluated: result,
    trueOutput: prevOutput,
    falseOutput: { fallback: true },
    timestamp: new Date().toISOString(),
  };
};

const nodeExecutors: Record<string, NodeExecutor> = {
  trigger: executeTrigger,
  llm: executeLLM,
  email: executeEmail,
  db: executeDB,
  http: executeHTTP,
  condition: executeCondition,
};

export async function executeWorkflow(workflow: Workflow): Promise<{
  status: string;
  outputs: Record<string, unknown>;
  logs: Array<{ nodeId: string; input: unknown; output: unknown; timestamp: string }>;
}> {
  const context: ExecutionContext = {
    inputs: {},
    outputs: {},
    logs: [],
    userId: workflow.userId,
  };

  const nodeMap = new Map(workflow.nodes.map(n => [n.id, n]));
  const edgesBySource = new Map<string, Edge[]>();
  
  for (const edge of workflow.edges) {
    const existing = edgesBySource.get(edge.source) || [];
    existing.push(edge);
    edgesBySource.set(edge.source, existing);
  }

  const sortedNodes = topologicalSort(workflow.nodes, workflow.edges);
  
  for (const nodeId of sortedNodes) {
    const node = nodeMap.get(nodeId);
    if (!node) continue;

    const executor = nodeExecutors[node.type];
    if (!executor) {
      console.log(`Unknown node type: ${node.type}`);
      continue;
    }

    try {
      const input = Object.values(context.outputs).pop();
      const output = await executor(node, { ...context, inputs: { ...context.inputs, [nodeId]: input } });
      
      context.outputs[nodeId] = output;
      context.logs.push({
        nodeId,
        input: Object.values(context.outputs).slice(-2)[0] || null,
        output,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      context.logs.push({
        nodeId,
        input: null,
        output: { error: String(error) },
        timestamp: new Date().toISOString(),
      });
      return {
        status: 'failed',
        outputs: context.outputs,
        logs: context.logs,
      };
    }
  }

  return {
    status: 'completed',
    outputs: context.outputs,
    logs: context.logs,
  };
}

function topologicalSort(nodes: Node[], edges: Edge[]): string[] {
  const inDegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();
  
  for (const node of nodes) {
    inDegree.set(node.id, 0);
    adjacency.set(node.id, []);
  }
  
  for (const edge of edges) {
    inDegree.set(edge.target, (inDegree.get(edge.target) || 0) + 1);
    adjacency.get(edge.source)?.push(edge.target);
  }
  
  const queue: string[] = [];
  for (const [nodeId, degree] of inDegree) {
    if (degree === 0) queue.push(nodeId);
  }
  
  const result: string[] = [];
  while (queue.length > 0) {
    const nodeId = queue.shift()!;
    result.push(nodeId);
    
    for (const neighbor of adjacency.get(nodeId) || []) {
      inDegree.set(neighbor, (inDegree.get(neighbor) || 1) - 1);
      if (inDegree.get(neighbor) === 0) queue.push(neighbor);
    }
  }
  
  return result;
}