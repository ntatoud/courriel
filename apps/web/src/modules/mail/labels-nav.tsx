import { RiAddLine, RiMoreLine } from "@remixicon/react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Effect } from "effect";
import { useState } from "react";

import type { Folder } from "@courriel/contracts/mail/folder";
import { useMutation } from "@courriel/effect-query/use-mutation";
import { m } from "@courriel/i18n/messages";
import { useConfirm } from "@courriel/ui/alert-dialog";
import { Button } from "@courriel/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@courriel/ui/menu";
import {
  SidebarGroup,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuItem,
  useSidebar,
} from "@courriel/ui/sidebar";
import { toast } from "@courriel/ui/toast";

import { api } from "#/lib/api.ts";
import { useAccount } from "#/modules/accounts/account-context.ts";
import { ConfirmDialog } from "#/modules/app/confirm-dialog.tsx";
import { refileFilters } from "#/modules/filters/kept-filters.ts";
import { FolderLink } from "#/modules/mail/folder-link.tsx";
import { LabelColorItems } from "#/modules/mail/label-color-items.tsx";
import { setLabelColor } from "#/modules/mail/label-colors.ts";
import { LabelDialog } from "#/modules/mail/label-dialog.tsx";
import { folderAfter } from "#/modules/mail/label-folder.ts";
import { LabelsMenu } from "#/modules/mail/labels-menu.tsx";
import { showLabelChange } from "#/modules/mail/mail-cache.ts";
import { refreshMail } from "#/modules/mail/mail-queries.ts";
import { useOffline } from "#/modules/offline/connection.ts";

const LabelMenu = ({
  isOffline,
  name,
  onDelete,
  onRename,
}: {
  readonly isOffline: boolean;
  readonly name: string;
  readonly onDelete: () => void;
  readonly onRename: () => void;
}) => (
  <Menu>
    <MenuTrigger
      render={<SidebarMenuAction aria-label={m.mail_label_actions({ name })} />}
    >
      <RiMoreLine aria-hidden />
    </MenuTrigger>
    <MenuContent>
      <MenuItem onSelect={onRename}>{m.mail_label_rename()}</MenuItem>
      <LabelColorItems label={name} />
      <MenuItem destructive disabled={isOffline} onSelect={onDelete}>
        {m.mail_label_delete()}
      </MenuItem>
    </MenuContent>
  </Menu>
);

interface Naming {
  readonly isOpen: boolean;
  readonly label: string | null;
}

export const LabelsNav = ({
  folder,
  labels,
}: {
  readonly folder: string | null;
  readonly labels: readonly Folder[];
}) => {
  const [naming, setNaming] = useState<Naming>({ isOpen: false, label: null });
  const account = useAccount();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const confirmDelete = useConfirm<null>();
  const isOffline = useOffline();
  const { state } = useSidebar();
  const { mutate } = useMutation(api.mail.deleteLabel.mutationOptions());

  const nameNew = () => {
    setNaming({ isOpen: true, label: null });
  };

  const follow = async (label: Parameters<typeof folderAfter>[1]) => {
    const next = folder === null ? null : folderAfter(folder, label);

    if (next !== null && next !== folder) {
      await navigate({
        params: { account, folder: next },
        to: "/mail/u/$account/$folder",
      });
    }
  };

  const remove = async (name: string) => {
    if (!(await confirmDelete(null))) {
      return;
    }

    const isDone = await Effect.runPromise(
      mutate({ payload: { name }, query: { account } }).pipe(
        Effect.match({ onFailure: () => false, onSuccess: () => true })
      )
    );

    if (!isDone) {
      toast.error(m.mail_label_failed());

      return;
    }

    setLabelColor(account, name, null);
    refileFilters(account, { from: name, to: null });
    showLabelChange(queryClient, account, { from: name, to: null });

    await follow({ from: name, to: null });
    await refreshMail(queryClient, account);
  };

  return (
    <SidebarGroup className="mt-6">
      {state === "collapsed" ? (
        <LabelsMenu folder={folder} labels={labels} onNew={nameNew} />
      ) : (
        <>
          <div className="flex items-center justify-between pr-0.5 pl-3">
            <h2 className="text-sidebar-foreground/70 text-xs font-medium">
              {m.mail_labels()}
            </h2>
            <Button
              aria-label={m.mail_label_new()}
              onClick={nameNew}
              size="icon-sm"
              variant="ghost"
            >
              <RiAddLine aria-hidden />
            </Button>
          </div>
          <SidebarMenu>
            {labels.map((label) => (
              <SidebarMenuItem key={label.id}>
                <FolderLink folder={label} />
                <LabelMenu
                  isOffline={isOffline}
                  name={label.name}
                  onDelete={() => {
                    void remove(label.name);
                  }}
                  onRename={() => {
                    setNaming({ isOpen: true, label: label.name });
                  }}
                />
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </>
      )}
      <LabelDialog
        isOpen={naming.isOpen}
        label={naming.label}
        onClose={() => {
          setNaming({ isOpen: false, label: naming.label });
        }}
        onDone={async (name) => {
          setNaming({ isOpen: false, label: naming.label });

          if (naming.label !== null) {
            await follow({ from: naming.label, to: name });
          }
        }}
      />
      <ConfirmDialog
        action={m.mail_label_delete()}
        confirm={confirmDelete}
        description={m.mail_label_delete_description()}
        title={m.mail_label_delete_title()}
      />
    </SidebarGroup>
  );
};
