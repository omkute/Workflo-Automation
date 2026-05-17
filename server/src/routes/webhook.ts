import { Router } from 'express';
import prisma from '../db/prisma.js';
import { executeWorkflow } from '../services/execution-engine.js';

const router = Router();

router.post('/:workflowId', async (req, res) => {
  try {
    const workflowId = req.params.workflowId;

    const workflow = await prisma.workflow.findFirst({
      where: { id: workflowId, isActive: true },
    });

    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found or inactive' });
    }

    const execution = await prisma.workflowExecution.create({
      data: {
        workflowId: workflow.id,
        userId: workflow.userId,
        status: 'running',
        inputData: req.body,
      },
    });

    let result;
    try {
      result = await executeWorkflow({
        id: workflow.id,
        userId: workflow.userId,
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
      executionId: execution.id,
      status: completedExecution.status,
      message: `Workflow ${result.status}`,
    });
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;