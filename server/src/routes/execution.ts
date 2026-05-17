import { Router } from 'express';
import prisma from '../db/prisma.js';
import { authMiddleware, AuthRequest } from '../middleware/auth.js';
import { executeWorkflow } from '../services/execution-engine.js';

const router = Router();

router.post('/:workflowId/execute', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const workflowId = req.params.workflowId;

    const workflow = await prisma.workflow.findFirst({
      where: { id: workflowId, userId: req.userId },
    });

    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    const body = req.body || {};
    const execution = await prisma.workflowExecution.create({
      data: {
        workflowId: workflow.id,
        userId: req.userId!,
        status: 'running',
        inputData: body.inputData || {},
      },
    });

    let result;
    try {
      result = await executeWorkflow({
        id: workflow.id,
        userId: req.userId,
        nodes: workflow.nodes as any[],
        edges: workflow.edges as any[],
      });
    } catch (error) {
      result = {
        status: 'failed',
        outputs: {},
        logs: [{ nodeId: 'error', input: null, output: { error: String(error) }, timestamp: new Date().toISOString() }],
      };
    }

    const completedExecution = await prisma.workflowExecution.update({
      where: { id: execution.id },
      data: {
        status: result.status,
        outputData: result.outputs,
        completedAt: new Date(),
      },
    });

    res.json({
      execution: completedExecution,
      logs: result.logs,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:workflowId/executions', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const workflowId = req.params.workflowId;

    const workflow = await prisma.workflow.findFirst({
      where: { id: workflowId, userId: req.userId },
    });

    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    const executions = await prisma.workflowExecution.findMany({
      where: { workflowId: workflow.id },
      orderBy: { startedAt: 'desc' },
      take: 20,
    });

    res.json(executions);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/executions/:id', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const execution = await prisma.workflowExecution.findFirst({
      where: { id: req.params.id, userId: req.userId },
      include: { workflow: true },
    });

    if (!execution) {
      return res.status(404).json({ error: 'Execution not found' });
    }

    res.json(execution);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;