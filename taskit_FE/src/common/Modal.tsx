import { useCreateProject } from "@/app/projects/hooks/project";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useForm } from "react-hook-form";
import { getErrorMessage } from "@/lib/errors";

export default function CreateProjectModal({
  visible,
  setVisible,
}: {
  visible: boolean;
  setVisible: (visible: boolean) => void;
}) {
  const { mutateAsync: createProject, isPending } = useCreateProject();
  type FormValues = {
    projectName: string;
    projectDescription: string;
  };

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setError,
  } = useForm<FormValues>({
    defaultValues: {
      projectName: "",
      projectDescription: "",
    },
    mode: "onSubmit",
  });

  const onSave = async (values: FormValues) => {
    try {
      await createProject({
        name: values.projectName,
        description: values.projectDescription,
      });
      setVisible(false);
      reset();
    } catch (err) {
      // Show why (duplicate name, too long, server down...), instead of failing silently.
      setError("root", { message: getErrorMessage(err, "Couldn't create the project. Please try again.") });
    }
  };

  return (
    <div>
      <Dialog open={visible} onOpenChange={setVisible}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleSubmit(onSave)}>
            <DialogHeader>
              <DialogTitle>New project</DialogTitle>
              <DialogDescription>A project holds your board, diagrams and whiteboards.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4">
              <div className="grid gap-3 mt-5">
                <Label htmlFor="projectName">Name</Label>
                <Input
                  id="projectName"
                  placeholder="Project Name"
                  maxLength={100}
                  {...register("projectName", {
                    required: "Project Name is required",
                    validate: (v) => v.trim() !== "" || "Project Name is required",
                    maxLength: { value: 100, message: "Name must be at most 100 characters" },
                  })}
                />
                {errors.projectName && (
                  <p className="text-sm text-destructive">
                    {errors.projectName.message}
                  </p>
                )}
              </div>
              <div className="grid gap-3">
                <Label htmlFor="projectDescription">Description</Label>
                <Input
                  id="projectDescription"
                  placeholder="project description"
                  maxLength={2000}
                  {...register("projectDescription", {
                    maxLength: { value: 2000, message: "Description must be at most 2000 characters" },
                  })}
                />
              </div>
              {errors.projectDescription && (
                <p className="text-sm text-destructive">{errors.projectDescription.message}</p>
              )}
              {errors.root && (
                <p role="alert" className="text-sm text-destructive">
                  {errors.root.message}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                You&apos;re added automatically. Invite teammates by email from the project page.
              </p>
            </div>
            <DialogFooter className="mt-5">
              <DialogClose asChild>
                <Button variant="outline">Cancel</Button>
              </DialogClose>
              <Button type="submit" variant="brand" disabled={isPending}>
                {isPending ? "Creating…" : "Create project"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
