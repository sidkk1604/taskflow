
from fastapi import APIRouter, HTTPException, Depends
from psycopg.rows import dict_row

from db import get_connection
from schemas import TaskCreate
from dependencies import get_current_user

router = APIRouter(
    prefix="/tasks",
    tags=["Tasks"]
)


# CREATE TASK
@router.post("", status_code=201)
def create_task(
    task: TaskCreate,
    current_user: dict = Depends(get_current_user)
):

    with get_connection() as conn:
        with conn.cursor(row_factory=dict_row) as cur:
            cur.execute(
                """
                INSERT INTO tasks (title, description, status, user_id)
                VALUES (%s, %s, %s, %s)
                RETURNING id, title, description, status, created_at, user_id;
                """,
                (
                    task.title,
                    task.description,
                    task.status,
                    current_user["id"]
                )
            )

            new_task = cur.fetchone()

    return {
        "message": "Task created successfully",
        "task": new_task
    }


# GET ALL TASKS OF CURRENT USER
@router.get("")
def get_tasks(
    current_user: dict = Depends(get_current_user)
):

    with get_connection() as conn:
        with conn.cursor(row_factory=dict_row) as cur:
            cur.execute(
                """
                SELECT *
                FROM tasks
                WHERE user_id = %s
                ORDER BY id;
                """,
                (current_user["id"],)
            )

            tasks = cur.fetchall()

    return tasks


# UPDATE TASK
@router.put("/{task_id}")
def update_task(
    task_id: int,
    updated_task: TaskCreate,
    current_user: dict = Depends(get_current_user)
):

    with get_connection() as conn:
        with conn.cursor(row_factory=dict_row) as cur:
            cur.execute(
                """
                UPDATE tasks
                SET title = %s,
                    description = %s,
                    status = %s
                WHERE id = %s AND user_id = %s
                RETURNING id, title, description, status, created_at, user_id;
                """,
                (
                    updated_task.title,
                    updated_task.description,
                    updated_task.status,
                    task_id,
                    current_user["id"]
                )
            )

            task = cur.fetchone()

    if task is None:
        raise HTTPException(
            status_code=404,
            detail="Task not found"
        )

    return {
        "message": "Task updated successfully",
        "task": task
    }


# DELETE TASK
@router.delete("/{task_id}")
def delete_task(
    task_id: int,
    current_user: dict = Depends(get_current_user)
):

    with get_connection() as conn:
        with conn.cursor(row_factory=dict_row) as cur:
            cur.execute(
                """
                DELETE FROM tasks
                WHERE id = %s AND user_id = %s
                RETURNING id, title, description, status, user_id;
                """,
                (
                    task_id,
                    current_user["id"]
                )
            )

            task = cur.fetchone()

    if task is None:
        raise HTTPException(
            status_code=404,
            detail="Task not found"
        )

    return {
        "message": "Task deleted successfully",
        "task": task
    }
