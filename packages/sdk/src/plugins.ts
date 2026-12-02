export interface SlashCommandPlugin {
  id: string;
  trigger: string;
  label: string;
  description: string;
  execute: (context: { roomSlug: string; authorName: string }) => string;
}

export interface DevOpsCommandPlugin {
  command: string;
  description: string;
  run: (args: string[]) => string;
}

export interface SmartBlockPlugin {
  id: string;
  name: string;
  category: 'elearning' | 'devops' | 'rd' | 'pm';
  templateMarkdown: string;
}

export class ElearningPadPluginRegistry {
  private slashCommands = new Map<string, SlashCommandPlugin>();
  private devOpsCommands = new Map<string, DevOpsCommandPlugin>();
  private smartBlocks = new Map<string, SmartBlockPlugin>();

  registerSlashCommand(plugin: SlashCommandPlugin): () => void {
    this.slashCommands.set(plugin.id, plugin);
    return () => this.slashCommands.delete(plugin.id);
  }

  registerDevOpsCommand(plugin: DevOpsCommandPlugin): () => void {
    this.devOpsCommands.set(plugin.command.toLowerCase(), plugin);
    return () => this.devOpsCommands.delete(plugin.command.toLowerCase());
  }

  registerSmartBlock(plugin: SmartBlockPlugin): () => void {
    this.smartBlocks.set(plugin.id, plugin);
    return () => this.smartBlocks.delete(plugin.id);
  }

  listSlashCommands(): SlashCommandPlugin[] {
    return Array.from(this.slashCommands.values());
  }

  listDevOpsCommands(): DevOpsCommandPlugin[] {
    return Array.from(this.devOpsCommands.values());
  }

  listSmartBlocks(): SmartBlockPlugin[] {
    return Array.from(this.smartBlocks.values());
  }

  runDevOpsCommand(command: string, args: string[]): string | null {
    const plugin = this.devOpsCommands.get(command.toLowerCase());
    return plugin ? plugin.run(args) : null;
  }
}

export const defaultPluginRegistry = new ElearningPadPluginRegistry();
